# Vault

Terminal password vault, written in Lyn.

Vault keeps a local file sealed with a master password. The browser talks to that same open Vault. Bitwarden import talks to the Bitwarden server from Lyn. Import, sync, and the browser bridge do not print secrets.

This is not a 1:1 clone of Bitwarden.

## Run

Lyn programs start with `lyn archivo.lyn`. A `.sh` file is not the start path.

The installed `~/.local/bin/lyn` can lag the checkout. Vault needs the Lyn that has the TUI library:

```bash
LYN_ROOT=/datos/Proyectos/lyn /datos/Proyectos/lyn/target/debug/lyn /datos/Proyectos/clave/vault.lyn
```

Headless check of the vault logic, on a throwaway folder:

```bash
VAULT_HOME=/tmp/vault-smoke VAULT_SMOKE=1 LYN_ROOT=/datos/Proyectos/lyn /datos/Proyectos/lyn/target/debug/lyn /datos/Proyectos/clave/vault.lyn
```

The first start creates the vault. Later starts ask for the master password.

The default file is `~/.local/share/vault/vault`. If an older Clave vault is already at `~/.local/share/clave/vault`, Vault opens that file. Another vault named `work` is `vault-work`. Each save keeps the previous file as `vault.bak`.

## Map

```mermaid
flowchart TD
  start["lyn vault.lyn"] --> vault["vault.lyn"]
  vault --> tui["std/tui.lyn"]
  vault --> keys["keys and lock"]
  vault --> file["local sealed vault"]
  vault --> clip["terminal clipboard"]
  vault --> bw["Bitwarden HTTPS"]
  vault --> sock["local browser socket"]
  host["vault-host from host.lyn"] --> sock
  popup["browser popup"] --> host
  page["page content script"] --> host
  popup --> unlock["master password in the popup"]
  unlock --> vault
  tui --> screen["white vault"]
  file --> screen
```

## Browser flow

```mermaid
sequenceDiagram
  participant Page
  participant Popup
  participant Host as vault-host
  participant Vault as vault.lyn
  Popup->>Host: ping
  Host->>Vault: locked or unlocked
  Popup->>Host: unlock with the master password
  Host->>Vault: open the sealed file
  Page->>Host: save or fill
  Host->>Vault: write or read the entry
  Popup->>Page: fill the chosen login
```

## Controls

- Arrows: move
- Enter: open an entry
- `a`: add
- `/`: search name, user, URL, note, folder, and extra fields
- `[` and `]`: previous or next folder
- `c`: copy the password
- `u`: copy the user
- `w`: copy the URL
- `t`: copy the authenticator code
- `r`: reveal or hide secrets on an entry. In edit, Ctrl-R reveals the password
- `e`: edit name, user, password, URL, note, folder, authenticator, extra URLs, and extra fields
- `f`: attach a file to the open entry
- `o`: save the attachment files into a folder
- `d`: delete
- Ctrl-G: generator while editing. Left and right change length. `s` toggles symbols
- `p`: change the master password
- `i`: sign in to Bitwarden if needed, then import and update entries
- `b`: send entries that Bitwarden does not already have, then sync
- `x`: export the encrypted vault
- `k`: restore `vault.bak`
- `y`: set a sync folder. After unlock, Vault merges entries from that folder. A differing copy is kept as `name (sync)`
- `v`: vault list
- `l`: lock
- Ctrl-L: lock from edit
- `q`: quit

In edit, extra URLs and extra fields use ` | ` between lines.

The vault locks after two minutes without a key. A copied secret is cleared from the clipboard after 30 seconds.

Typing accepts UTF-8, including `ñ` and accented letters.

## Import

Bitwarden login, card, identity, secure note, and SSH key fields come from the sync reply after Vault opens them. A matching entry is updated. A file can also be attached inside Vault and saved back out with `o`.

Bitwarden accounts that use Argon2 are not opened yet. PBKDF2 accounts are.

Press `i` in the unlocked vault. If Vault is not signed in to Bitwarden, it asks for the Bitwarden email, password, and code. The import stays inside Vault and does not print the entries.

## Browser

The browser runs the extension in JavaScript. The native host is `host.lyn`, built once as a program the browser can start:

```bash
LYN_ROOT=/datos/Proyectos/lyn /datos/Proyectos/lyn/target/debug/lyn --aot /datos/Proyectos/clave/host.lyn -o /datos/Proyectos/clave/vault-host
LYN_ROOT=/datos/Proyectos/lyn /datos/Proyectos/lyn/target/debug/lyn /datos/Proyectos/clave/install.lyn
```

Then load `/datos/Proyectos/clave/browser` from the browser add-on page. Vault has to be running. If it is locked, the toolbar popup asks for the master password and unlocks that same Vault. The password is cleared from the popup after it is sent, and the popup does not show saved passwords.

The popup lists the logins for the current site by name and user. Choosing a login fills the page. Sending a login asks before saving it in Vault, including pages that continue with a button instead of a form submit. If Vault is locked at that moment, the page asks you to unlock it from the Vault button and waits up to two minutes. A login saved on `accounts.google.com` also matches YouTube, Gmail, and the other Google sites.

The bridge listens only on a user socket under the Vault folder. `install.lyn` writes `vault.json` and removes the old `clave.json` host manifest.

Firefox is not installed on this machine. The installed browser is Zen, which uses the same native-messaging layout. A temporary add-on stays loaded until Zen closes. After a change to the extension files, reload it from the add-on debugging page. After a change to `vault.lyn`, quit Vault and start it again.

## Crypto

The master password is stretched with PBKDF2-HMAC-SHA256. The vault is sealed with ChaCha20 and HMAC-SHA256. Authenticator codes use HMAC-SHA1, because that is what TOTP asks for. Bitwarden fields use AES-256-CBC and HMAC-SHA256.

Copy uses the terminal clipboard sequence. Bitwarden sync uses Lyn HTTPS.

The screen is drawn with `std/tui.lyn`. The theme is white. The list uses a folder column with counts, a search line, an entry table, and a detail panel. An empty vault shows the next keys in the middle of the entry panel. The status line keeps the shortcuts visible. Unlock and the other prompts sit in a centered block. A headless drawing, with sample rows and no vault file, is:

```bash
VAULT_TUI=dump LYN_ROOT=/datos/Proyectos/lyn /datos/Proyectos/lyn/target/debug/lyn /datos/Proyectos/clave/vault.lyn
```
