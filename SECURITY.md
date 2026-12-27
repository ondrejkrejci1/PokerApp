# Security

PokerApp is a local tabletop bookkeeping utility. Use only a trusted private network. The optional mobile host is explicitly enabled; disable it when finished. Do not expose ports to the Internet, forward ports, or use public Wi-Fi.

HTTP is not encrypted. Anyone who obtains the generated access URL can operate the table. The secret fragment is used as a request-header key; it does not protect against local network interception. The local host binds to loopback and the LAN host binds to a selected private IPv4 address. No multi-user authorization or account isolation is implemented.

The custom HTTP listener is not intended to serve untrusted networks. It performs bounded request parsing, host/key checks, and optional origin checks; it is not a hardened HTTP server. Do not treat the ledger as a secure financial record.

Session files reside in the current user's local application data. Do not commit them, share them publicly, or include actual player details in issue reports. Use synthetic data when reporting problems. If a security issue is found, avoid disclosing secrets and use a private reporting channel if the repository has one.
