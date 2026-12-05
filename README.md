# Personal Finances

A local-first Ubuntu desktop finance manager, built with Python, Flask, SQLite and pywebview. Launch it as a desktop window; a standalone browser mode is no longer provided. Your transactions and account data stay on your machine; no cloud account or external database is required.

## Features

- **Dashboard:** Choose a calendar month to see income, expenses, that month's saldo, cumulative saldo, account balances, and a category-expenses pie chart and a 12-month saldo line chart for the selected year.
- **Transactions:** Record, edit and delete income, expenses and transfers. Sort and filter records by month.
- **Accounts:** Create and manage accounts, opening balances and account status. Transfers change account balances without counting as income or expenses.
- **Categories:** Manage income and expense categories. Referenced categories and accounts have deletion restrictions.
- **Recurring contracts:** Schedule weekly, monthly, quarterly, half-yearly and yearly income or expense payments, optionally with an end date. Confirm a due payment to create its transaction; record price changes with effective dates and optionally override the amount actually paid.
- **Reports:** View monthly totals and chronological cumulative saldo with sorting options.
- **Appearance:** Toggle light and dark themes in Settings.
- **Storage paths:** Choose independent SQLite database and backup directories in Settings. Changes are copied and applied after restarting the application; original files are retained. The Ubuntu desktop window provides native Browse and Open Folder buttons.
- **Backup management:** Create, download and delete consistent SQLite backups from Settings. An automatic backup is taken at launch when the previous automatic backup is at least 14 days old, or if none exists.
- **Local privacy:** SQLite files and the Flask session secret live outside the Git repository, in the user's application-data directory.

## Project layout

```text
Personal_finances/
├── desktop.py                     # Ubuntu desktop entry point
├── install_launcher.sh            # Installs a per-user .desktop launcher
├── src/
│   └── personal_finances/         # Application package
│       ├── __init__.py
│       ├── app.py                     # Flask routes, forms, validation and API
│       ├── database.py                # Account, transaction, report and contract queries
│       ├── migrations.py              # SQLite schema and migration steps
│       ├── storage.py                 # Local data paths and legacy DB import
│       ├── backups.py                 # SQLite backup management
│       ├── templates/                 # Jinja pages and reusable dialogs
│       │   └── components/
│       └── static/
│           ├── main.js                # Forms, dialogs and charts
│           ├── theme.js               # Theme toggle and preference persistence
│           └── style.css              # UI theme and layout
├── tests/
│   └── test_finances.py           # Isolated finance/migration/backup tests
├── migrate_to_src.sh              # One-time package relocation
├── pyproject.toml                # Python package metadata
├── requirements.txt
├── .gitignore
├── LICENSE                       # Apache License 2.0
└── README.md
```

The repository intentionally contains **no** user database, backups, environment files, compiled Python files or virtual environment.

## Installation (Ubuntu/Linux)

Python 3 with `venv`, `pip`, GTK/WebKit and pywebview is required. On Ubuntu, install desktop dependencies (package names may vary by Ubuntu release):

```bash
sudo apt update
sudo apt install python3-venv python3-pip python3-gi python3-gi-cairo gir1.2-gtk-3.0 gir1.2-webkit2-4.1
```

In the project directory, create a virtual environment and launch the desktop app:

```bash
python3 -m venv --system-site-packages .venv
source .venv/bin/activate
pip install -r requirements.txt
python desktop.py
```

The embedded Flask service is an internal implementation detail of the desktop window, listening only on a random localhost port. No separate website/browser launcher is distributed. **Delete the old root-level `app.py`** if it is the obsolete browser launcher; keep `src/personal_finances/app.py`, which contains the desktop UI's internal routes.

For an application-menu launcher:

```bash
chmod +x install_launcher.sh
./install_launcher.sh
```

The launcher points to your current project directory and its `.venv`; reinstall it if you move the checkout.

## Moving an existing installation to the src layout

For the one-time migration, **close the app**, back up the project, and copy the update ZIP files into the repository root (keep the paths). Run:

```bash
chmod +x migrate_to_src.sh
./migrate_to_src.sh
```

This moves the existing `personal_finances/` directory to `src/personal_finances/`, without overwriting an existing destination. The source folder should no longer remain in the project root. The `desktop.py` entry point and tests add `src/` to Python's import path, so you can keep running `python desktop.py` without reinstalling your virtual environment. For an editable installation used by other tooling, optionally run `pip install -e .`. If you already moved the directory manually, running the script again is safe.

Data stored under `~/.local/share/personal-finances/` (or your configured storage paths) is not moved.

## Storage location changes

Settings lets you type absolute paths for the database and backup directories. In the native Ubuntu desktop window, Browse and Open Folder use the local file manager. Data is copied to the new locations when you save; **fully close and restart the app** before making new transactions. The original source files are not deleted, so verify your data in the new location and make a backup before manually cleaning up old copies. Do not select an existing database destination.

The settings file is saved under the XDG application-data directory as `storage.json`. Theme preference is saved to `appearance.json` in the application-data directory.

## First use

1. Create your accounts and enter their opening balances under **Accounts**.
2. Add income and expense categories under **Categories**.
3. Record income, expenses and transfers under **Transactions**.
4. Add recurring payments under **Contracts**; confirm payments as they occur.
5. Use **Dashboard** and **Reports** for monthly figures and **Settings** for backups.

All amounts are stored as integer cents to avoid floating-point rounding in financial records.

### How the balances work

| Metric | Definition |
| --- | --- |
| Monthly income | Income transactions dated within the selected month |
| Monthly expenses | Expense transactions dated within the selected month |
| Monthly saldo | Monthly income minus monthly expenses; calculated independently for each month |
| Cumulative saldo | Total recorded income minus expenses up to the report cutoff, across months |
| Account balance | Account opening balance plus incoming transactions/transfers minus outgoing transactions/transfers |

Transfers are excluded from income, expenses and saldo. Monthly reporting uses **transaction dates**, not a separately configurable accounting month. A salary or rent transaction entered on the 26th belongs to the calendar month containing that date, even if it is intended for the following month. Account opening balances are not added to cumulative saldo.

## Data, migrations and backups

By default, the application stores private files here:

```text
~/.local/share/personal-finances/
├── finances.db
├── .flask_secret
└── backups/
    ├── auto-...db
    └── manual-...db
```

`XDG_DATA_HOME` can change the parent location. Set `PERSONAL_FINANCES_DATA_DIR` to use a specific directory, for example for a portable setup or tests:

```bash
PERSONAL_FINANCES_DATA_DIR=/path/to/private-data python desktop.py
```

On startup, the app initializes or migrates the database using SQLite's `user_version` (currently schema version 2). If an older `finances.db` is found next to the project root, it is copied **once** into the application-data directory when no destination database exists; the original is preserved. Back up your data before changing versions.

Backups use SQLite's backup API and are validated for integrity. Automatic backups are checked at launch, not by a constantly running scheduler; they are not a replacement for off-device backups. Deleting a backup in Settings removes that backup file. The SQLite database is **not encrypted**.

## Development and tests

Run tests from the repository root:

```bash
python -m unittest discover -s tests -v
python -m compileall -q src/personal_finances desktop.py tests
node --check src/personal_finances/static/main.js  # Optional: requires Node.js
node --check src/personal_finances/static/theme.js
```

The Python tests use a temporary data directory and cover account/report arithmetic, scheduled payments, migration compatibility and backup operations. They do not yet cover the full Flask UI or a real Ubuntu desktop session.

### Git workflow

```bash
git init                           # Only if this isn't already a Git repository
git add .
git status                         # Confirm no financial data is being staged
git commit -m "Organize finance manager and document current features"
```

`.gitignore` excludes local databases and secret files. A file already committed to Git remains tracked even if added to `.gitignore`; remove it from the index with `git rm --cached <path>` without deleting the local copy. Never commit actual financial records, backups or session secrets.

## Current limitations

- Single-user local application; no multi-device sync or bank integration.
- Transactions are entered manually; recurring payments require confirmation.
- Calendar-month reporting; no separate accounting-period assignment.
- No built-in database encryption, duplicate detection or advanced budgeting charts.
- Desktop view requires a supported Linux graphical session and GTK/WebKit integration.

## License

Apache License 2.0; see [LICENSE](LICENSE).