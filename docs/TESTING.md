# Testing

## Portable check

With Node.js 18 or newer, run:

```sh
node tests/browser.test.cjs
```

This loads the embedded JavaScript with a minimal mocked DOM, disables network startup, and checks basic pure helper behavior. It does not open a real browser, simulate mobile operation or verify the desktop code.

## Windows smoke checklist (not run in preparation environment)

- Compile and launch using `PokerApp\Spustit.cmd`; confirm the WPF window appears.
- Start/pause the timer, edit the structure, and verify state reopens after closing.
- Open the local companion and confirm the page loads and reconnects.
- On a trusted private network only, explicitly enable and then disable the mobile companion; verify the disabled link stops accepting operations.
- Use synthetic player data; verify the displayed state survives closing and reopening. Do not use real balances or personal details.
- In an empty, disposable folder, run `Instalovat.cmd` with a custom destination containing spaces; run again after closing the application and inspect its backup directory. Check that the session data directory is unaffected.

The preparation environment is Linux, so the Windows-specific compile, WPF GUI, CMD execution, and real network integration have not been verified. This is a public-source preparation, not a release readiness certification.
