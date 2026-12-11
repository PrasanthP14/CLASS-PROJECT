# TaskFlow — Project & Task Management

TaskFlow is a MERN application for managing projects, team accounts, assignments, task progress, and deadlines. The existing React/Vite frontend and Express/Mongoose backend are used; no separate project is required.

## Run locally

1. Configure `backend/.env` with `MONGO_URI`, `JWT_SECRET`, and a strong server-only `ADMIN_KEY`. Keep this file private and out of version control. The `ADMIN_KEY` value must never be added to frontend files or API responses.
2. In a terminal, run `cd backend`, `npm install`, then `npm run dev`.
3. In another terminal, run `npm install` from this directory, then `npm run dev`.
4. Open the Vite URL (normally `http://localhost:5173`). The API listens on port `5001`.

The frontend defaults to `http://localhost:5001` for the API. For a deployed frontend, configure `VITE_API_URL` to the backend's public origin in the frontend environment (for example, in the hosting provider's environment settings).

Public registration always creates a `user` account. There is deliberately no public Admin registration. To provision an existing account, a trusted operator can run `npm run provision-admin` from `backend/` and confirm the exact account email. The script promotes only an active existing User, can explicitly normalize a case-mismatched legacy role, never creates a duplicate account, and requires trusted access to the configured MongoDB connection. Admin login additionally requires `ADMIN_KEY` in `backend/.env`; restart the backend after configuring it. Admins can create login-enabled team accounts from Team Management.

## Authentication and authorization

Send `Authorization: Bearer <token>` with private requests.

- `POST /api/auth/register` — create a user with `name`, `email`, `password`, and `confirmPassword`.
- `POST /api/auth/login` — accepts `email`, `password`, and a requested `requestedRole` (`user` or `admin`). Admin login also requires `adminKey`, validated against the server-only `ADMIN_KEY`. The API checks the stored role; the selection does not grant privileges.
- `GET /api/auth/me` — return the authenticated account, verified from the database.
- `GET /api/users/profile`, `PATCH /api/users/profile` — view and update the signed-in user's profile.
- `GET /api/users/getusers` — Admin-only account listing.

Admins manage team accounts and tasks and can create projects with team allocations. Any authenticated user can create and manage projects they own; users cannot allocate other accounts. Users can also read projects allocated to them and assigned tasks, change their own task status, and add progress comments. Project access is scoped by database relationships.

## Projects

- `GET /api/projects` and `GET /api/projects/myprojects` — list projects visible to the signed-in account; Admins can use `?managed=true` to list only projects they created for task assignment.
- `GET /api/projects/:id` — view an authorized project.
- `POST /api/projects/create` (or `POST /api/projects`) — create a project owned by the authenticated account. Admins can allocate their team; other users can only include themselves.
- `PUT /api/projects/:id` (or `PATCH /api/projects/:id`) — update a project the account is authorized to manage.
- `DELETE /api/projects/:id` — delete an owned project; Admins may also delete projects.

Projects have an automatic `projectId`, name, description, manager, assigned team, start/end dates (the end date is presented as the due date), priority, and status (`Planning`, `In Progress`, `Active` for older records, `On Hold`, `Completed`, `Cancelled`). The existing MongoDB fields `manager` and `endDate` are retained for compatibility; the API also accepts `projectManager` and `dueDate` aliases. Progress is calculated from completed tasks. A project cannot be marked Completed while it has unfinished tasks.

## Team

All `/api/team` operations are Admin-only. A team profile is linked to one `User` account rather than duplicating login records.

- `GET /api/team` — list members with project/task workload counts.
- `POST /api/team` — create a User account and team profile (`name`, `email`, `password`, `designation`; optional department, contact number, availability).
- `PATCH /api/team/:id` — update team profile/account details.
- `DELETE /api/team/:id` — deactivate the account, revoke login access, unassign its tasks, and remove project allocation.

Availability options are `Available`, `Busy`, and `Unavailable`.

## Tasks, activity, and notifications

- `GET /api/tasks` — Admin task list or the signed-in user's assigned tasks; supports `search`, `project`, `priority`, `status`, and `sort=asc|desc`. `project=All` (or an omitted project filter) returns all tasks the account is permitted to view.
- `GET /api/tasks/stats` — MongoDB-backed task counts and completion percentage.
- `POST /api/tasks` — Admin-only; creates a project task assigned to a member allocated to that project.
- `GET /api/tasks/:id` — view an authorized task.
- `PATCH /api/tasks/:id` — Admin task edits; users may update only their own task status.
- `DELETE /api/tasks/:id` — Admin-only.
- `GET /api/tasks/:id/activity` and `POST /api/tasks/:id/comments` — task activity and progress comments.
- `GET /api/dashboard/summary` — role-scoped project/task statistics, recent tasks, deadlines, and Admin workload data.
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, and `PATCH /api/notifications/read-all` — notifications and read state.

Task status is `Pending`, `In Progress`, `Review`, or `Completed`. Overdue is calculated from due date and completion status. Deadline reminders are materialized from assigned tasks when the notifications endpoint is read; no email or external push service is configured.

## Data model

- `User` stores authentication, actual role, active state, and optional team/profile fields.
- `TeamMember` is a membership profile referencing a single `User` and its Admin owner.
- `Project` stores dates, priority, status, manager, team allocations, and creator.
- `Task` references its project, assignee, and creator.
- `TaskActivity` stores comments, assignment, and status history.
- `Notification` references the recipient and optionally a task or project.

Previously stored non-project task documents are not migrated automatically; the general-purpose API only exposes project-linked tasks. Existing legacy collections are not deleted by the application.
Admin Key verification uses the backend environment and does not add a database field. The `User.role` value remains the authority for access; public registration continues to create only `user` accounts.

## Validation performed

- `npm run build` — frontend production build.
- `npm run lint` — frontend lint.
- `node --check` — all 30 backend JavaScript source files.
- Mocked controller checks — Admin Key required/incorrect/correct/unconfigured cases, role mismatch, and `project=All` filtering.

MongoDB-backed end-to-end create/update/login workflows were not exercised. The production build completes with a non-blocking warning that the main JavaScript bundle exceeds 500 kB.
