<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Frontend/API boundary
- Keep route and UI code independent of providers: route all backend access through module services and one shared API client, with DTOs and mappings outside presentation code.
- Read the API base URL from environment configuration and keep bearer-token retrieval and HTTP error handling centralized so replacing the API does not require rewriting screens.
- Resolve browser tokens through a client-side provider and pass SSR credentials per request; never store user tokens in a shared server module.

## Standalone .NET backend
- Keep the ASP.NET Core/PostgreSQL solution under `backend`, independently deployable from the TanStack frontend, so API providers remain replaceable.
- Keep transaction and accounting rules in backend services, DTO validation in contracts, and EF mappings in Data, so controllers only orchestrate requests.
- Protect all business endpoints with JWT; provision the single owner explicitly and store only hashes for passwords and rotating refresh tokens.
- Apply EF migrations explicitly before startup; configure database credentials, signing keys, and owner provisioning through external secrets, never checked-in values.
- Verify the backend using .NET tests and the PostgreSQL smoke script; keep build outputs and test databases outside the repository.
