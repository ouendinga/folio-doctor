<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Repo health: React Doctor

React/Next repo → to keep it **clean and secure**, run **`npx -y react-doctor@latest`** when adding features or before considering a section done, **prioritizing Security findings** (then Bugs). Treat each finding as a **hypothesis**: read the code before fixing or dismissing (false positives exist); never suppress without evidence. Iterate fast with `--verbose --scope changed`. Aligns with the dependency-security audit rule.
