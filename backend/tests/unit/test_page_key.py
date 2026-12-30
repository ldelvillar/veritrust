"""Tests of the key that tells whether two links point to the same page."""

import pytest

from app.utils.page_key import page_key

PAGE = "https://www.medio.es/salud/articulo"


@pytest.mark.parametrize(
    "url",
    [
        "http://www.medio.es/salud/articulo",
        "https://medio.es/salud/articulo",
        "https://WWW.Medio.es/salud/articulo",
        "https://www.medio.es/salud/articulo/",
        "https://www.medio.es/salud/articulo#comentarios",
        "https://www.medio.es/salud/articulo?utm_source=whatsapp&fbclid=abc",
    ],
)
def test_links_to_the_same_page_share_their_key(url):
    assert page_key(url) == page_key(PAGE)


@pytest.mark.parametrize(
    "url",
    [
        "https://www.medio.es/salud/otro",
        "https://www.medio.es/salud/Articulo",
        "https://otro.es/salud/articulo",
        "https://www.medio.es/salud/articulo?id=7",
        "https://www.medio.es:8443/salud/articulo",
    ],
)
def test_links_to_different_pages_do_not(url):
    assert page_key(url) != page_key(PAGE)


def test_parameters_that_are_not_utf8_keep_their_pages_apart():
    assert page_key("https://a.es/p?q=%E9") != page_key("https://a.es/p?q=%E8")
