"""Sample knowledge base articles, and links from them to some of the sample tickets."""

import random
from datetime import datetime, timedelta

from sqlalchemy import select

from .db import article_tickets, articles, tickets

CATEGORIES = ["Bookings", "Online ordering", "Patient portals", "Networks", "Support plans", "General"]

# title, category, body, words that make a ticket subject a likely match
ARTICLES = [
    (
        "Fixing double bookings",
        "Bookings",
        "Double bookings usually happen when two people book the same slot within a few seconds, or when a calendar was edited while a guest was checking out.\n\n1. Open the booking calendar and find the two bookings.\n2. Check that the slot lock is switched on under Settings, Bookings.\n3. Move the later booking to a free slot and tell the guest.\n4. If it keeps happening, ask the customer to send the times of the last three clashes so we can check the logs.",
        ("double booking",),
    ),
    (
        "Booking confirmation emails not arriving",
        "Bookings",
        "Check three things in order.\n\n1. The guest's address. A typo is the cause more often than anything else.\n2. The customer's spam folder. Ask the guest to search for the sender name.\n3. The sending domain. If the customer changed their domain recently, the mail records need to be updated.\n\nOnce fixed, resend the confirmation from the booking page.",
        ("confirmation",),
    ),
    (
        "Adding a second booking calendar",
        "Bookings",
        "A second room or location can have its own calendar with separate opening hours.\n\n1. Go to Settings, Calendars and choose Add calendar.\n2. Set the opening hours and the slot length.\n3. Add the new calendar to the booking form so guests can pick it.\n\nExisting bookings stay on the original calendar.",
        ("second booking calendar", "calendar"),
    ),
    (
        "Booking widget shows a blank box",
        "Bookings",
        "A blank widget almost always means the website now blocks the script that draws it. Ask the customer's web developer to allow our booking script in the page's content security settings, then clear the website cache and reload.",
        ("widget", "booking form", "booking page"),
    ),
    (
        "Orders not printing in the kitchen",
        "Online ordering",
        "When orders arrive on the tablet but nothing prints:\n\n1. Check the printer is on, has paper and shows as connected.\n2. On the tablet, open Settings, Printers and print a test page.\n3. If the test page fails, remove the printer and add it again.\n4. If the test page works, check that the kitchen printer is chosen for the order type.",
        ("printing", "printer"),
    ),
    (
        "Customer charged twice at checkout",
        "Online ordering",
        "A double charge is normally one real charge and one authorisation that has not been released yet. Check the payment provider's dashboard. If there are two captured payments, refund one and note the order number on the ticket. If one is only an authorisation, tell the customer it drops off within five working days.",
        ("charged twice", "payment"),
    ),
    (
        "Setting up collection time slots",
        "Online ordering",
        "Collection slots are set per weekday under Settings, Collection. Each day needs an opening time, a closing time and a slot length. A day with no times shows no slots, which is the usual reason Sunday is empty.",
        ("collection", "slots"),
    ),
    (
        "Discount codes: dates and limits",
        "Online ordering",
        "A code is rejected when it is past its end date, over its use limit, or limited to a product that is not in the basket. Open the code under Marketing, Discounts and check all three. End dates run to the end of that day.",
        ("discount",),
    ),
    (
        "Patient portal login problems",
        "Patient portals",
        "If a patient cannot sign in:\n\n1. Ask them to use the reset link on the sign-in page.\n2. Check the address on their record matches the one they are using.\n3. After three failed tries the account locks for 15 minutes. Wait, or unlock it from the patient's record.\n\nNever ask a patient for their password.",
        ("login", "sign in", "password", "portal"),
    ),
    (
        "Appointment reminders not sent",
        "Patient portals",
        "Reminders go out at the time set under Settings, Reminders. Check the reminder is switched on, that the patient has agreed to messages, and that the appointment is more than the reminder lead time away. Reminders are not sent for appointments booked inside that window.",
        ("reminder", "appointment"),
    ),
    (
        "Wi-Fi keeps dropping",
        "Networks",
        "Dropouts in one area point to the access point nearest to it; dropouts everywhere point to the router.\n\n1. Note the times and the rooms affected.\n2. Restart the router, wait two minutes, then restart the access points.\n3. Check for a firmware update.\n4. If it continues, we visit and check the channel settings and cabling.",
        ("wi-fi", "wifi", "network", "internet"),
    ),
    (
        "Slow connection checklist",
        "Networks",
        "Run a speed test on a wired computer first. If the wired result is far below the plan, the line or router is the cause. If the wired result is fine, the Wi-Fi is the cause. Record both results on the ticket before escalating.",
        ("slow",),
    ),
    (
        "What each support plan covers",
        "Support plans",
        "Essential: email support in working hours and monthly updates.\nStandard: phone and email support, remote fixes and quarterly health checks.\nPremium: everything in Standard, plus priority response and on-site visits.\n\nTargets for replying and solving depend on the ticket's priority, not on the plan.",
        ("plan", "contract", "renewal"),
    ),
    (
        "Asking for a change to a plan",
        "Support plans",
        "Customers can move up a plan at any time and down a plan at renewal. Note the request on the ticket, confirm the new price in writing, and pass it to the account manager.",
        ("upgrade", "change"),
    ),
    (
        "Writing a good reply",
        "General",
        "Start with the answer or the next step. Use plain words and short sentences. Say what you have done and what happens next, with a date if there is one. Check the customer's name and organization before sending, and keep anything internal in a note.",
        (),
    ),
]


def seed_articles(conn, rng: random.Random, now: datetime) -> None:
    """Add the articles and link each to some tickets whose subject fits."""
    subjects = conn.execute(select(tickets.c.id, tickets.c.subject, tickets.c.created_at)).all()
    for index, (title, category, body, words) in enumerate(ARTICLES):
        created = now - timedelta(days=rng.randint(30, 85) - index)
        updated = created + timedelta(days=rng.randint(0, 20))
        article_id = conn.execute(
            articles.insert().values(
                title=title,
                category=category,
                body=body,
                created_at=created.isoformat(timespec="seconds"),
                updated_at=min(updated, now).isoformat(timespec="seconds"),
            )
        ).inserted_primary_key[0]
        matches = [t for t in subjects if any(w in t.subject.lower() for w in words)]
        rng.shuffle(matches)
        for ticket in matches[: rng.randint(1, 5)]:
            conn.execute(
                article_tickets.insert().values(
                    article_id=article_id,
                    ticket_id=ticket.id,
                    linked_at=max(datetime.fromisoformat(ticket.created_at), created).isoformat(timespec="seconds"),
                )
            )
