# Fold & Keep Expo builds

- Always build Expo apps locally on this Mac. Every `eas build` invocation must include `--local`. Never submit a build to EAS cloud or another remote builder, even as a fallback.
- Account authentication and retrieval of existing signing credentials, provisioning profiles and build configuration are allowed for local builds. Keep credentials private.
- If a local build is blocked, report the exact blocker and what is needed to continue locally.
