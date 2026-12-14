# Security Policy

## Reporting a vulnerability

Please use a [private GitHub Security Advisory](https://github.com/panxing318/fujivision/security/advisories/new) instead of opening a public issue.

Include:

- The affected file, version, or commit
- A minimal reproduction or proof of concept
- Potential impact on credentials, local data, or camera settings
- Suggested mitigation, if available

Do not include real API keys, private images, identity documents, or complete camera-backup contents in a report.

## Credential handling

The project must not commit API keys, access tokens, passwords, private service endpoints, or signing material. If a secret is accidentally committed, revoke or rotate it first; removing it from a later commit alone does not make it safe.

## Camera safety

Potential camera-impacting defects are treated as security-relevant when they can bypass validation, corrupt recipe settings, misreport a write result, or undermine recovery. Keep the affected camera disconnected until the behavior is understood.

## Scope notes

FujiVision currently has no account system or hosted backend. User-configured third-party AI services and camera firmware have their own security and privacy properties; this policy covers the code and documentation in this repository.
