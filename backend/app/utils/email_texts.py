"""Wording of the emails about an Analysis, in each language of the app."""

from dataclasses import dataclass

from app.core.locales import Locale


@dataclass(frozen=True)
class NoticeTexts:
    """One notice: its subject, the heading and text inside, and its button."""

    subject: str
    heading: str
    body: str
    button: str


@dataclass(frozen=True)
class EmailTexts:
    """Every notice in one language, with the line that closes them all."""

    ready: NoticeTexts
    no_claims: NoticeTexts
    failed: NoticeTexts
    footer: str


EMAIL_TEXTS: dict[Locale, EmailTexts] = {
    "es": EmailTexts(
        ready=NoticeTexts(
            subject="Tu análisis de VeriTrust está listo",
            heading="Tu análisis está listo",
            body="Hemos terminado de verificar tu contenido. Ya puedes consultar el veredicto, las fuentes y la explicación.",
            button="Ver el informe",
        ),
        no_claims=NoticeTexts(
            subject="No encontramos afirmaciones médicas en tu contenido",
            heading="No encontramos afirmaciones médicas",
            body="Hemos revisado tu contenido, pero no contenía afirmaciones médicas que pudiéramos verificar. Prueba con otro texto o enlace.",
            button="Ver el análisis",
        ),
        failed=NoticeTexts(
            subject="Tu análisis de VeriTrust no pudo completarse",
            heading="No pudimos completar tu análisis",
            body="Ha surgido un problema al verificar tu contenido. Abre el informe para ver los detalles o volver a intentarlo.",
            button="Ver los detalles",
        ),
        footer="VeriTrust · Verificación de información médica con IA",
    ),
    "en": EmailTexts(
        ready=NoticeTexts(
            subject="Your VeriTrust analysis is ready",
            heading="Your analysis is ready",
            body="We have finished checking your content. You can now see the verdict, the sources and the explanation.",
            button="See the report",
        ),
        no_claims=NoticeTexts(
            subject="We found no medical claims in your content",
            heading="We found no medical claims",
            body="We went through your content, but it had no medical claims we could check. Try another text or link.",
            button="See the analysis",
        ),
        failed=NoticeTexts(
            subject="Your VeriTrust analysis could not be completed",
            heading="We could not complete your analysis",
            body="Something went wrong while checking your content. Open the report to see the details or try again.",
            button="See the details",
        ),
        footer="VeriTrust · Medical information checked with AI",
    ),
    "de": EmailTexts(
        ready=NoticeTexts(
            subject="Ihre VeriTrust-Analyse ist fertig",
            heading="Ihre Analyse ist fertig",
            body="Wir haben Ihren Inhalt fertig geprüft. Sie können jetzt das Urteil, die Quellen und die Erklärung ansehen.",
            button="Bericht ansehen",
        ),
        no_claims=NoticeTexts(
            subject="Wir haben in Ihrem Inhalt keine medizinischen Behauptungen gefunden",
            heading="Keine medizinischen Behauptungen gefunden",
            body="Wir haben Ihren Inhalt geprüft, aber er enthielt keine medizinischen Behauptungen, die wir überprüfen konnten. Versuchen Sie es mit einem anderen Text oder Link.",
            button="Analyse ansehen",
        ),
        failed=NoticeTexts(
            subject="Ihre VeriTrust-Analyse konnte nicht abgeschlossen werden",
            heading="Wir konnten Ihre Analyse nicht abschließen",
            body="Beim Prüfen Ihres Inhalts ist ein Problem aufgetreten. Öffnen Sie den Bericht, um die Details zu sehen oder es erneut zu versuchen.",
            button="Details ansehen",
        ),
        footer="VeriTrust · Medizinische Informationen, mit KI geprüft",
    ),
    "fr": EmailTexts(
        ready=NoticeTexts(
            subject="Votre analyse VeriTrust est prête",
            heading="Votre analyse est prête",
            body="Nous avons fini de vérifier votre contenu. Vous pouvez maintenant consulter le verdict, les sources et l’explication.",
            button="Voir le rapport",
        ),
        no_claims=NoticeTexts(
            subject="Nous n’avons trouvé aucune affirmation médicale dans votre contenu",
            heading="Aucune affirmation médicale trouvée",
            body="Nous avons examiné votre contenu, mais il ne contenait aucune affirmation médicale que nous puissions vérifier. Essayez avec un autre texte ou lien.",
            button="Voir l’analyse",
        ),
        failed=NoticeTexts(
            subject="Votre analyse VeriTrust n’a pas pu être terminée",
            heading="Nous n’avons pas pu terminer votre analyse",
            body="Un problème est survenu lors de la vérification de votre contenu. Ouvrez le rapport pour voir les détails ou réessayer.",
            button="Voir les détails",
        ),
        footer="VeriTrust · Vérification d’informations médicales par IA",
    ),
    "it": EmailTexts(
        ready=NoticeTexts(
            subject="La tua analisi di VeriTrust è pronta",
            heading="La tua analisi è pronta",
            body="Abbiamo finito di verificare il tuo contenuto. Ora puoi consultare il verdetto, le fonti e la spiegazione.",
            button="Vedi il report",
        ),
        no_claims=NoticeTexts(
            subject="Non abbiamo trovato affermazioni mediche nel tuo contenuto",
            heading="Non abbiamo trovato affermazioni mediche",
            body="Abbiamo esaminato il tuo contenuto, ma non conteneva affermazioni mediche che potessimo verificare. Prova con un altro testo o link.",
            button="Vedi l’analisi",
        ),
        failed=NoticeTexts(
            subject="Non è stato possibile completare la tua analisi di VeriTrust",
            heading="Non siamo riusciti a completare la tua analisi",
            body="Si è verificato un problema durante la verifica del tuo contenuto. Apri il report per vedere i dettagli o riprovare.",
            button="Vedi i dettagli",
        ),
        footer="VeriTrust · Verifica di informazioni mediche con IA",
    ),
    "nl": EmailTexts(
        ready=NoticeTexts(
            subject="Je VeriTrust-analyse is klaar",
            heading="Je analyse is klaar",
            body="We zijn klaar met het controleren van je inhoud. Je kunt nu het oordeel, de bronnen en de uitleg bekijken.",
            button="Rapport bekijken",
        ),
        no_claims=NoticeTexts(
            subject="We hebben geen medische beweringen in je inhoud gevonden",
            heading="Geen medische beweringen gevonden",
            body="We hebben je inhoud bekeken, maar er stonden geen medische beweringen in die we konden controleren. Probeer een andere tekst of link.",
            button="Analyse bekijken",
        ),
        failed=NoticeTexts(
            subject="Je VeriTrust-analyse kon niet worden voltooid",
            heading="We konden je analyse niet voltooien",
            body="Er ging iets mis bij het controleren van je inhoud. Open het rapport om de details te bekijken of het opnieuw te proberen.",
            button="Details bekijken",
        ),
        footer="VeriTrust · Medische informatie gecontroleerd met AI",
    ),
    "nb": EmailTexts(
        ready=NoticeTexts(
            subject="VeriTrust-analysen din er klar",
            heading="Analysen din er klar",
            body="Vi er ferdige med å sjekke innholdet ditt. Nå kan du se konklusjonen, kildene og forklaringen.",
            button="Se rapporten",
        ),
        no_claims=NoticeTexts(
            subject="Vi fant ingen medisinske påstander i innholdet ditt",
            heading="Vi fant ingen medisinske påstander",
            body="Vi gikk gjennom innholdet ditt, men det hadde ingen medisinske påstander vi kunne sjekke. Prøv en annen tekst eller lenke.",
            button="Se analysen",
        ),
        failed=NoticeTexts(
            subject="VeriTrust-analysen din kunne ikke fullføres",
            heading="Vi kunne ikke fullføre analysen din",
            body="Det oppsto et problem da vi sjekket innholdet ditt. Åpne rapporten for å se detaljene eller prøve på nytt.",
            button="Se detaljene",
        ),
        footer="VeriTrust · Medisinsk informasjon sjekket med KI",
    ),
    "da": EmailTexts(
        ready=NoticeTexts(
            subject="Din VeriTrust-analyse er klar",
            heading="Din analyse er klar",
            body="Vi er færdige med at tjekke dit indhold. Du kan nu se konklusionen, kilderne og forklaringen.",
            button="Se rapporten",
        ),
        no_claims=NoticeTexts(
            subject="Vi fandt ingen medicinske påstande i dit indhold",
            heading="Vi fandt ingen medicinske påstande",
            body="Vi gennemgik dit indhold, men det havde ingen medicinske påstande, vi kunne tjekke. Prøv en anden tekst eller et andet link.",
            button="Se analysen",
        ),
        failed=NoticeTexts(
            subject="Din VeriTrust-analyse kunne ikke fuldføres",
            heading="Vi kunne ikke fuldføre din analyse",
            body="Der opstod et problem, da vi tjekkede dit indhold. Åbn rapporten for at se detaljerne eller prøve igen.",
            button="Se detaljerne",
        ),
        footer="VeriTrust · Medicinsk information tjekket med AI",
    ),
    "sv": EmailTexts(
        ready=NoticeTexts(
            subject="Din VeriTrust-analys är klar",
            heading="Din analys är klar",
            body="Vi har granskat klart ditt innehåll. Nu kan du se omdömet, källorna och förklaringen.",
            button="Visa rapporten",
        ),
        no_claims=NoticeTexts(
            subject="Vi hittade inga medicinska påståenden i ditt innehåll",
            heading="Vi hittade inga medicinska påståenden",
            body="Vi gick igenom ditt innehåll, men det hade inga medicinska påståenden som vi kunde granska. Prova en annan text eller länk.",
            button="Visa analysen",
        ),
        failed=NoticeTexts(
            subject="Din VeriTrust-analys kunde inte slutföras",
            heading="Vi kunde inte slutföra din analys",
            body="Ett problem uppstod när vi granskade ditt innehåll. Öppna rapporten för att se detaljerna eller försöka igen.",
            button="Visa detaljerna",
        ),
        footer="VeriTrust · Medicinsk information granskad med AI",
    ),
    "pl": EmailTexts(
        ready=NoticeTexts(
            subject="Twoja analiza VeriTrust jest gotowa",
            heading="Twoja analiza jest gotowa",
            body="Sprawdziliśmy Twoją treść. Możesz już zobaczyć werdykt, źródła i wyjaśnienie.",
            button="Zobacz raport",
        ),
        no_claims=NoticeTexts(
            subject="Nie znaleźliśmy twierdzeń medycznych w Twojej treści",
            heading="Nie znaleźliśmy twierdzeń medycznych",
            body="Przejrzeliśmy Twoją treść, ale nie zawierała twierdzeń medycznych, które moglibyśmy sprawdzić. Spróbuj z innym tekstem lub linkiem.",
            button="Zobacz analizę",
        ),
        failed=NoticeTexts(
            subject="Nie udało się ukończyć Twojej analizy VeriTrust",
            heading="Nie udało się ukończyć Twojej analizy",
            body="Podczas sprawdzania Twojej treści wystąpił problem. Otwórz raport, aby zobaczyć szczegóły lub spróbować ponownie.",
            button="Zobacz szczegóły",
        ),
        footer="VeriTrust · Informacje medyczne sprawdzane przez AI",
    ),
}
