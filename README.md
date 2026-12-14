# TransLogix

System TMS dla małej i średniej firmy transportowej. Flota, kierowcy, zlecenia, klienci, koszty, faktury i terminy w jednym panelu, na komputerze i telefonie.

## Funkcje

- **Pulpit:** wskaźniki, mapa tras, przychody i koszty
- **Flota:** karty pojazdów i naczep, zdjęcia, dokumenty, historia serwisu, wynik finansowy pojazdu
- **Zlecenia:** automatyczna numeracja, trasa drogowa (km, czas, zł/km), statusy, eksport CSV
- **Terminy:** przeglądy, polisy OC/AC/OCPD, tachograf, badania i uprawnienia kierowców, widok listy i kalendarza
- **Finanse:** koszty paliwa i opłat, spalanie, marża zlecenia, faktury VAT do druku i PDF, płatności
- **Klienci:** baza kontrahentów z obrotami i należnościami
- **Role:** właściciel, dyspozytor, kierowca; kierowca ma panel na telefon (statusy, zdjęcie CMR, zgłaszanie usterek)
- **Konto:** logowanie dwuetapowe (kod z aplikacji w telefonie), zmiana własnego hasła
- **Automatyzacje:** codzienne przypomnienia e-mail, codzienna kopia zapasowa i jej pobieranie, integracja GPS (`POST /api/gps`)
- **PWA:** instalacja na telefonie, tryb jasny i ciemny, wyszukiwarka globalna (Ctrl+K)

## Uruchomienie lokalne

Wymagany Node.js 20+.

```bash
npm install
npm run dev
```

Otwórz http://localhost:3000 i zaloguj się jako `admin` / `admin` (albo hasłem z `.env`, jeśli go masz). Tryb deweloperski startuje z danymi demonstracyjnymi i jest dostępny tylko z tego komputera; do testów z telefonu w tej samej sieci użyj `npm run dev:lan`.

Wersja produkcyjna na własnym komputerze:

```bash
npm run setup     # tworzy .env z losowym hasłem admina i kluczem sesji (pokazuje hasło)
npm run build
npm start         # http://localhost:3000
```

Dane trzymane są w katalogu `data/` (baza, wgrane pliki, kopie zapasowe).

## Wdrożenie na serwer

Potrzebujesz serwera VPS z Dockerem, otwartymi portami 80 i 443 oraz domeny wskazującej na serwer.

```bash
git clone https://github.com/kkamilll/TransFlow.git && cd TransFlow
cp .env.example .env
nano .env                   # DOMAIN, APP_PASSWORD (min. 10 znaków), SESSION_SECRET (min. 32 znaki)
docker compose up -d --build
```

Caddy sam pobiera i odnawia certyfikat HTTPS. Hasło konta `admin` jest w `APP_PASSWORD`, a kolejne konta dodasz w **Ustawienia → Konta**.

| Zadanie | Polecenie |
|---|---|
| Aktualizacja | `git pull && docker compose up -d --build` |
| Logi | `docker compose logs -f app` |
| Kopia danych poza serwer | `docker compose cp app:/app/data ./kopia-$(date +%F)` |
| Przywrócenie kopii | `docker compose stop app`, skopiuj plik na `/app/data/translogix_db.json`, `docker compose start app` |

Wszystkie opcje (SMTP, GPS, mapy, kopie) opisuje [`.env.example`](.env.example). Hosting serverless (np. Vercel) nie jest obsługiwany, bo aplikacja potrzebuje trwałego dysku.

## Bezpieczeństwo

- Osobne konta z rolami, hasła haszowane scryptem, opcjonalne logowanie dwuetapowe (TOTP)
- Podpisana sesja (HttpOnly, Secure przy HTTPS), unieważniana po zmianie hasła lub uprawnień
- Limit prób logowania, ochrona CSRF, walidacja wszystkich danych po stronie serwera
- Typ wgrywanych plików sprawdzany po zawartości
- Nagłówki CSP, HSTS i X-Frame-Options
- W produkcji aplikacja nie wystartuje bez silnego hasła i klucza sesji

## Technologie

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Zod · Leaflet · Docker + Caddy
