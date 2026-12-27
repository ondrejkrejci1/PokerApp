# PokerApp

A Windows desktop tournament clock and manual tabletop chip ledger built in C# and WPF. A browser companion can display the ledger and accept operator input locally. The current interface is Czech; this repository provides English technical documentation.

**Status:** early development (based on v0.3). This is a local bookkeeping tool for tabletop chips, not an online wagering platform or a payment processor. No real-money services or online game accounts are integrated.

## Highlights

- Configurable level durations, pauses, and blind display with a stopwatch-based countdown.
- Starting chip stack configuration and persistent local snapshots.
- Manual player/chip bookkeeping, session history buffers, and a browser companion.
- Optional browser access on a trusted private network, disabled until explicitly enabled.

## Getting started

Requirements: Windows, .NET Framework 4.8, and a modern browser for the companion page.

1. Extract the repository ZIP or clone the repository.
2. Run `PokerApp\Spustit.cmd` from the extracted folder to compile and launch in place. Close an existing instance first.
3. Alternatively run `Instalovat.cmd`. The installer copies sources to `%LOCALAPPDATA%\Programs\PokerApp`. It accepts an optional destination path as its first argument. Existing application files are copied to a backup directory before replacement. The installer does not migrate or overwrite the session data directory.

For development in Visual Studio, open `PokerApp/PokerApp.csproj` and install the .NET Framework 4.8 targeting pack and desktop development workload. Build and run the project. The WPF executable embeds `table.html` at build time.

## Controls

| Key / UI | Purpose |
| --- | --- |
| Space | Start / pause the timer |
| F11 / Esc | Enter or leave full screen |
| Struktura | Edit the level structure |
| Stack | Configure the starting chip value |
| Stůl | Open the local browser companion |
| Mobil | Explicitly enable or disable companion access over a private LAN |
| Reset | Reset the clock |

## Local data and security

The application keeps state under `%LOCALAPPDATA%\PokerApp`, outside the installation folder. It uses `game.txt`, `stack.txt`, and `table.json`; back them up before upgrading or transferring machines. Run only one instance. See [SECURITY.md](SECURITY.md) for network limitations and safe handling of the generated URL. Never publicize or forward that URL.

## Repository layout

- `PokerApp/PokerApp.cs`: WPF shell, timer, configuration and clock persistence.
- `PokerApp/Table.cs`: table model, validations, persistence, browser hosting.
- `PokerApp/table.html`: embedded browser UI.
- `docs/ARCHITECTURE.md`: design, data flow and persistence.
- `docs/TESTING.md`: verification status and Windows smoke test.
- `Navod.txt`: existing Czech user guide.
- `tests/browser.test.cjs`: lightweight Node test of browser helper behavior.

## Limitations

Manual entries are only bookkeeping, not a rules engine. The client handles most operation-specific validation; the server validates ledger invariants and revisions, not all game rules. Big-blind ante display is informational and combined ante/all-in accounting is not fully supported. Review recorded amounts and outputs before confirming any action. Runtime behavior on Windows and mobile browsers requires local verification; see the testing guide.

## Contributing

Issues and focused pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and disclose limitations and test coverage. Never commit session data or secret URLs.

Licensed under the [MIT License](LICENSE).
