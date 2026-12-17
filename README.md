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
- A dashboard (Dashboard in the side menu): ticket volume by week and median first reply and solve times by priority, SLA breaches by week and satisfaction over time, as line and bar charts, with summary figures above. The breach counts use the SLA targets in `backend/sla.py`. Satisfaction is the weekly average of the ratings customers leave.
- The knowledge base, from the side menu: help articles in categories, with search and a category filter. Write a new article or edit one from its page. An article lists the tickets linked to it.
- The ticket page has a Knowledge base section: search the articles, link one, and unlink it. The same component is `frontend/src/components/TicketArticles.tsx`, and the API is under `/api/tickets/{number}/articles`.
- SLA targets and clocks. Each priority has a target for the first reply and for solving the ticket: Urgent 1 hour and 4 hours, High 4 hours and 1 day, Normal 8 hours and 3 days, Low 1 day and 1 week. The clocks run in calendar hours from when the ticket was created and don't pause. The ticket list has an SLA column with the time left on each target, a marker for tickets in the last quarter of a target, red for breached ones, and an SLA filter for breached or due soon tickets. The ticket page shows the same two clocks in its side panel.
- Ticket detail: click a ticket to open it. It shows the conversation, oldest first, with the customer's messages, replies, internal notes (shaded yellow) and every change of status, priority or assignee. You can reply, add an internal note, record the customer's answer, and change the status, priority or assignee. Replies and notes are written as the ticket's assignee, so assign the ticket first. The first reply sets when the ticket was first answered; a note doesn't.
- Customer satisfaction: a solved ticket can be rated from 1 to 5, with a comment, on its own page at `/satisfaction/<ticket number>` (for example http://localhost:5180/satisfaction/1005 for a solved ticket). The rating shows as stars in the ticket list, which you can sort by. The `SatisfactionPanel` component shows the rating, or the link to the page, and shows on the ticket page.
