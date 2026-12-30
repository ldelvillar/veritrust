"""Best-effort email notifications through the Resend API."""

import logging
from html import escape

import httpx

from app.core.config import get_settings
from app.core.email_preferences import fetch_email_preferences
from app.core.locales import Locale
from app.core.report_url import build_report_url
from app.schemas.errors import ErrorCode
from app.utils.email_texts import EMAIL_TEXTS, EmailTexts, NoticeTexts

logger = logging.getLogger(__name__)

_EMAILS_PATH = "/emails"
_REQUEST_TIMEOUT_SECONDS = 10
# Brand logo on a transparent background, served by the frontend.
_LOGO_PATH = "/images/logo-1316x1316-no-bg.png"
# Subject prefix by the type of form the message came from.
_CONTACT_SUBJECT_PREFIX = {
    "contact": "Nuevo mensaje de contacto",
    "demo": "Nueva solicitud de demo",
}


class ContactEmailNotConfigured(RuntimeError):
    """Sending contact messages is not configured (Resend or the inbox is missing)."""


class ContactEmailError(RuntimeError):
    """The contact message could not be delivered through Resend."""


def _render_email_html(
    *, locale: Locale, texts: NoticeTexts, footer: str, base_url: str, report_url: str
) -> str:
    """Compose the email HTML with tables and inline styles that mail clients support."""
    logo_url = f"{base_url}{_LOGO_PATH}"
    return (
        f'<table lang="{locale}" role="presentation" width="100%" cellpadding="0" '
        'cellspacing="0" style="background:#f4f2ec;padding:32px 0;'
        'font-family:Helvetica,Arial,sans-serif;">'
        '<tr><td align="center">'
        '<table role="presentation" width="480" cellpadding="0" cellspacing="0" '
        'style="max-width:480px;background:#ffffff;border:1px solid #e4e6e0;'
        'border-radius:12px;">'
        '<tr><td style="padding:32px 40px 0;text-align:center;">'
        f'<img src="{logo_url}" alt="VeriTrust" width="64" height="64" '
        'style="display:inline-block;border:0;">'
        "</td></tr>"
        '<tr><td style="padding:20px 40px 8px;text-align:center;">'
        f'<h1 style="margin:0;font-size:20px;color:#12211f;">{texts.heading}</h1>'
        "</td></tr>"
        '<tr><td style="padding:0 40px 24px;text-align:center;">'
        f'<p style="margin:0;font-size:15px;line-height:1.6;color:#2e403d;">{texts.body}</p>'
        "</td></tr>"
        '<tr><td style="padding:0 40px 32px;text-align:center;">'
        f'<a href="{report_url}" style="display:inline-block;background:#0c4f52;'
        "color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;"
        f'padding:13px 30px;border-radius:8px;">{texts.button}</a>'
        "</td></tr>"
        '<tr><td style="padding:20px 40px;background:#faf9f5;'
        'border-top:1px solid #e4e6e0;border-radius:0 0 12px 12px;text-align:center;">'
        f'<p style="margin:0;font-size:12px;color:#62706e;">{footer}</p>'
        "</td></tr>"
        "</table></td></tr></table>"
    )


async def _send_email(*, to: str, subject: str, html: str, text: str) -> bool:
    """Send an email through Resend and return whether it was accepted, since a failure must never break the Analysis."""
    settings = get_settings()
    if not (settings.resend_api_key and settings.resend_from_email and to):
        return False

    payload = {
        "from": settings.resend_from_email,
        "to": [to],
        "subject": subject,
        "html": html,
        "text": text,
    }

    try:
        async with httpx.AsyncClient(timeout=_REQUEST_TIMEOUT_SECONDS) as client:
            response = await client.post(
                f"{settings.resend_base_url}{_EMAILS_PATH}",
                headers={"Authorization": f"Bearer {settings.resend_api_key}"},
                json=payload,
            )
            response.raise_for_status()
    except Exception:
        logger.warning("[Email] No se pudo enviar la notificación a %s", to)
        return False
    return True


async def send_operator_alert(subject: str, body: str) -> bool:
    """Email a service problem to the team inbox and return whether it was accepted."""
    return await _send_email(
        to=get_settings().contact_to_email,
        subject=f"[VeriTrust] {subject}",
        html=f"<p>{escape(body)}</p>",
        text=body,
    )


def _notice_for(texts: EmailTexts, error_code: ErrorCode | None) -> NoticeTexts:
    """Pick the ready, no-claims or failure notice that fits the Analysis's result."""
    if error_code is None:
        return texts.ready
    if error_code == ErrorCode.NO_MEDICAL_CLAIMS:
        return texts.no_claims
    return texts.failed


class ResendNotifier:
    """Email the end of an Analysis, in the user's language, with a link to its report."""

    async def finished(
        self,
        *,
        user_id: str,
        to: str,
        analysis_id: str,
        error_code: ErrorCode | None,
    ) -> None:
        """Send the ready, no-claims or failure notice if the user turned these emails on."""
        preferences = await fetch_email_preferences(user_id)
        if not preferences.analysis_emails:
            return
        texts = EMAIL_TEXTS[preferences.locale]
        notice = _notice_for(texts, error_code)
        report_url = build_report_url(analysis_id)
        await _send_email(
            to=to,
            subject=notice.subject,
            html=_render_email_html(
                locale=preferences.locale,
                texts=notice,
                footer=texts.footer,
                base_url=get_settings().app_base_url,
                report_url=report_url,
            ),
            text=f"{notice.heading}\n\n{notice.body}\n\n{notice.button}: {report_url}",
        )


def _render_contact_html(
    *,
    name: str,
    email: str,
    subject: str,
    message: str | None,
    metadata: dict[str, str] | None,
) -> str:
    """Compose a plain email with the form data, for the team to read."""
    rows = [("Nombre", name), ("Email", email), ("Asunto", subject)]
    if metadata:
        rows.extend(metadata.items())
    fields = "".join(
        "<tr>"
        '<td style="padding:4px 12px 4px 0;color:#6b6b7a;font-weight:600;'
        f'white-space:nowrap;vertical-align:top;">{escape(label)}</td>'
        f'<td style="padding:4px 0;color:#15162c;">{escape(value)}</td>'
        "</tr>"
        for label, value in rows
    )
    body = escape(message or "(sin mensaje)").replace("\n", "<br>")
    return (
        '<div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;">'
        '<table role="presentation" cellpadding="0" cellspacing="0" '
        f'style="font-size:14px;line-height:1.5;">{fields}</table>'
        '<p style="margin:16px 0 4px;color:#6b6b7a;font-weight:600;font-size:14px;">'
        "Mensaje</p>"
        f'<p style="margin:0;color:#15162c;font-size:14px;line-height:1.6;">{body}</p>'
        "</div>"
    )


async def send_contact_email(
    *,
    name: str,
    email: str,
    subject: str,
    message: str | None,
    metadata: dict[str, str] | None,
    contact_type: str,
) -> None:
    """Send a form message to the team inbox, propagating failures so it can be retried."""
    settings = get_settings()
    if not (
        settings.resend_api_key
        and settings.resend_from_email
        and settings.contact_to_email
    ):
        raise ContactEmailNotConfigured

    prefix = _CONTACT_SUBJECT_PREFIX.get(
        contact_type, _CONTACT_SUBJECT_PREFIX["contact"]
    )
    payload = {
        "from": settings.resend_from_email,
        "to": [settings.contact_to_email],
        "reply_to": [email],
        "subject": f"[VeriTrust] {prefix} — {subject}",
        "html": _render_contact_html(
            name=name,
            email=email,
            subject=subject,
            message=message,
            metadata=metadata,
        ),
    }

    try:
        async with httpx.AsyncClient(timeout=_REQUEST_TIMEOUT_SECONDS) as client:
            response = await client.post(
                f"{settings.resend_base_url}{_EMAILS_PATH}",
                headers={"Authorization": f"Bearer {settings.resend_api_key}"},
                json=payload,
            )
            response.raise_for_status()
    except Exception as exc:
        logger.warning("[Email] No se pudo enviar el mensaje de contacto")
        raise ContactEmailError from exc
