# Accountable Support

The starting point for the optional Claude Code Projects lesson at the end of Week 2 Day 4. Accountable Support is a ticket system for the support team behind [Accountable](https://github.com/ed-donner/accountable).

Make your own copy with **Use this template** rather than a fork. The steps are in [course/instructions.md](course/instructions.md).

## Running the app

You need Node.js 24 or later and [uv](https://docs.astral.sh/uv/) installed.

```
npm run dev
```

The first run fetches the frontend and backend packages, then starts both and prints the address. Open http://localhost:5180. The API runs on port 8780.

The first start also creates the database in `data/support.db` and fills it with sample data: about 150 tickets from 24 customer organizations. Every change you make is kept in that file, so it is still there after a refresh and after a restart.

Other commands:

- `npm run seed` resets the database to the sample data, after asking.
- `npm run check:quick` runs the type checks and the unit tests.
- `npm test` runs everything, including the end-to-end tests, which need Google Chrome and start the app on their own ports with a database of their own.

What it does so far:

- A layout with a side menu.
- The ticket list, which is the landing page: search over subjects, customers and organizations, filters by status, priority, organization and assignee, columns you can sort by, and a New ticket button. The search, filters and sort stay in the address, so you can bookmark or refresh a view.
- SLA targets and clocks. Each priority has a target for the first reply and for solving the ticket: Urgent 1 hour and 4 hours, High 4 hours and 1 day, Normal 8 hours and 3 days, Low 1 day and 1 week. The clocks run in calendar hours from when the ticket was created and don't pause. The ticket list has an SLA column with the time left on each target, a marker for tickets in the last quarter of a target, red for breached ones, and an SLA filter for breached or due soon tickets. The clock component is `frontend/src/components/Sla.tsx`, ready to drop onto the ticket page.
