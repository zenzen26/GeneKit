## Code Generation & Architecture Rules

### 1. Inheritance & Composition
- **Prefer composition over inheritance:** Default to interfaces, protocols, or dependency injection rather than deep class hierarchies.
- **Limit hierarchy depth:** Never create inheritance chains deeper than two levels (Base Class -> Subclass) unless explicitly required by the framework.
- **Strict "Is-A" relationship:** Only use inheritance when the subclass is a true behavioral subtype of the parent, never merely to share utility methods.
- **No speculative base classes:** Do not create abstract base classes or parent interfaces for a single implementation. Introduce abstractions only when two or more concrete variants exist.
- **Enforce Liskov Substitution:** Subclasses must honor the parent contract without throwing "Not Implemented" errors or altering expected return types.

### 2. Minimalism & No Unnecessary Code
- **Strict YAGNI (You Aren't Gonna Need It):** Implement only what is explicitly requested. Do not add unused helper functions, speculative parameters, or dead branches.
- **No boilerplate comments:** Do not write comments that merely restate the code (e.g., `// increment i`). Only comment to explain non-obvious *why* decisions.
- **Omit placeholder code:** Never output `// TODO`, `pass`, or mock implementations unless specifically asked to scaffold a structure.
- **Avoid premature optimization:** Write clear, idiomatic logic first; do not add caching, custom pooling, or complex abstractions without a stated performance requirement.
- **Minimal diff mindset:** When editing existing code, preserve surrounding logic and only modify lines directly tied to the task.

### 3. Commenting & Documentation
- **Strict necessity only:** Only add a comment when the code cannot express intent on its own (e.g., complex regex, non-obvious edge cases, or external API quirks). Never narrate *what* the code is doing.
- **Single-line default:** Use single-line comments (`//` or `#`) for any single sentence or brief note. Reserve multi-line comment blocks strictly for formal API docstrings when required by the codebase.
- **Short and concise:** Keep comments to one brief sentence or fragment. Avoid long-winded explanations, conversational prose, or multi-paragraph commentary.
- **No excuse comments:** Never use comments to justify convoluted, hacky, or roundabout logic. If code requires a long explanation to make sense, refactor the code instead.
- **Zero fluff:** Omit section dividers (e.g., `// --- Helpers ---`), commented-out dead code, and obvious parameter descriptions.
