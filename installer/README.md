# Accounting — Windows desktop app

## Release files

Each GitHub release contains exactly two downloadable assets:

- **Accounting-Setup-1.0.0.exe** — guided Windows installer. Choose the install directory; setup creates desktop and Start Menu shortcuts.
- **Accounting-Portable-1.0.0.zip** — extract anywhere and run `Accounting.exe`. No installer is required.

The version in each filename follows `package.json`.

## Build locally

On Windows with Node.js 22+:

1. `npm install`
2. `npm run dist:win` — creates the NSIS setup executable.
3. `npm run dist:portable` — creates the unpacked portable application in `release/win-unpacked`.

The release workflow zips the complete portable app directory and publishes both files to a GitHub Release.

## Data storage and migration

- Shared app data is stored under `%ProgramData%\Accounting`.
- The default database folder is `%ProgramData%\Accounting\Database`; a different folder can be selected on first launch.
- Uninstall removes application files but preserves the ProgramData profile and database.
- Browser IndexedDB is separate from the desktop app. Export a JSON backup in the browser app, then import it in the desktop app.

## Portable version

Extract the ZIP to a writable folder and launch `Accounting.exe`. Keep the extracted folder together; it contains the Electron runtime and application resources. The portable build stores its profile and default database in a `Data` folder beside `Accounting.exe`, so the extracted folder can be moved as a unit. The installed version continues to use `%ProgramData%\\Accounting`.
