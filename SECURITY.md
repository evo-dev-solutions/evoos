# Security policy

## Scope

EvoOS runs entirely in the browser. It has no server, no accounts and no analytics. The relevant risks are:

- **Untrusted code in the sandbox**: user JavaScript runs in a Web Worker with a CSP of `default-src 'none'` and `connect-src 'none'`, so it cannot reach the network. Network and storage globals are also shadowed.
- **Cross-site scripting** through file names, file contents, notes or command output: all user content is inserted as text, never as HTML. The only `innerHTML` writes use static icon markup.
- **Denial of service** by user code: each sandbox run is terminated after 3 seconds, and the disk has a size quota (8 MB).
- **Data loss**: the disk is saved in IndexedDB. Exporting regularly is recommended.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability reporting on this repository, or contact the maintainers through the Evo Dev Solutions organisation profile. We aim to acknowledge reports within 5 working days.

## Supported versions

Only the latest release on the `main` branch is supported.
