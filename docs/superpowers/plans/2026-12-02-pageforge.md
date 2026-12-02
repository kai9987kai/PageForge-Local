# PageForge v0.1 implementation
1. Train a deterministic small local text router on example edit requests; test separation and safe abstention. Keep the previous inspected target as tab-local working state.
2. Validate a typed patch format independently in the panel and in the active page. Limit operations to plain text, safe inline styles, hide, and safe editable content insertion. No scripts, URLs, forms, submissions, external calls or persistent hosts.
3. Use an MV3 side panel and isolated-world scripting. Inspect, stage, apply with explicit confirmation, undo only when safe, and export the patch as JSON. Bind each edit to its document and original node.
4. Test core behavior and DOM safety, provide a localhost demo, installation steps and a portable zip. Do not publish anywhere.
