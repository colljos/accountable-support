"""Text and people used to build the sample data."""

AGENTS = [
    ("Devon Rao", "devon.rao@accountable-support.example"),
    ("Kira Lindholm", "kira.lindholm@accountable-support.example"),
    ("Theo Marchetti", "theo.marchetti@accountable-support.example"),
    ("Bea Fontaine", "bea.fontaine@accountable-support.example"),
]

# name, industry, main contact, job title
ORGANIZATIONS = [
    ("Harbor & Pine", "Hospitality", "Sam Carter", "Owner"),
    ("Lantern Hotels", "Hospitality", "Elena Petrova", "Head of Operations"),
    ("Cobalt Ridge Roofing", "Construction", "Owen Walsh", "Managing Director"),
    ("Northlight Dental", "Healthcare", "Priya Nair", "Practice Manager"),
    ("Quarry Lane Brewing", "Food and drink", "Ben Adler", "Co-founder"),
    ("Kestrel Freight", "Logistics", "Jonas Weber", "Operations Director"),
    ("Fernhill Veterinary", "Healthcare", "Marcus Bell", "Practice Owner"),
    ("Bluebird Bakery", "Food and drink", "Ines Moreau", "Founder"),
    ("Saltmarsh Studio", "Professional services", "Noah Kim", "Creative Director"),
    ("Oakhaven Care", "Healthcare", "Grace Lindqvist", "Finance Director"),
    ("Stonebridge Accounting", "Professional services", "Aisha Rahman", "Partner"),
    ("Tallgrass Foods", "Food and drink", "Tomás Reyes", "Supply Chain Manager"),
    ("Greyfriars Property", "Real estate", "Daniel Osei", "Portfolio Manager"),
    ("Juniper Health", "Healthcare", "Hannah Okafor", "Chief Operating Officer"),
    ("Brightwater Solar", "Energy", "Ana Costa", "General Manager"),
    ("Marlowe Insurance", "Financial services", "Li Wei", "IT Director"),
    ("Pennant Sports Club", "Education and leisure", "Leo Marsh", "Club Manager"),
    ("Willow Creek Schools", "Education and leisure", "Fatima Haddad", "Business Manager"),
    ("Ironwood Joinery", "Manufacturing", "Ruth Adeyemi", "Owner"),
    ("Foxglove Interiors", "Retail", "Maya Lund", "Showroom Manager"),
    ("Copperline Electric", "Construction", "Carlos Vega", "Operations Manager"),
    ("Summit Trail Outfitters", "Retail", "Nora Hale", "Head of Ecommerce"),
    ("Alder & Finch Legal", "Professional services", "Yuki Tanaka", "Office Manager"),
    ("Redwood Print", "Manufacturing", "Peter Novak", "Plant Manager"),
]

# Invented extra contacts, two per organization, in organization order.
EXTRA_CONTACTS = [
    [("Lucy Marden", "Bookings Lead"), ("Tobias Reed", "Night Manager")],
    [("Camille Arnaud", "Reservations Manager"), ("Idris Bello", "IT Coordinator")],
    [("Hugh Pellegrino", "Office Manager"), ("Siobhan Doyle", "Estimator")],
    [("Dr. Anil Verma", "Dentist"), ("Katya Orlova", "Receptionist")],
    [("Mia Fontaine", "Taproom Manager"), ("Gus Halvorsen", "Head Brewer")],
    [("Elif Demir", "Dispatch Lead"), ("Rafael Ortiz", "Fleet Coordinator")],
    [("Dr. Helen Tran", "Vet"), ("Jamie Foster", "Front Desk Lead")],
    [("Cleo Marchand", "Shop Manager"), ("Paolo Greco", "Head Baker")],
    [("Zoe Abara", "Studio Producer"), ("Felix Brandt", "Designer")],
    [("Margit Soderberg", "Care Home Manager"), ("Tunde Ola", "Payroll Clerk")],
    [("Oliver Pratt", "Senior Accountant"), ("Mei Ling Zhou", "Office Administrator")],
    [("Beatriz Salgado", "Buyer"), ("Colm Gallagher", "Warehouse Lead")],
    [("Harriet Boyd", "Lettings Manager"), ("Sunil Mehta", "Facilities Coordinator")],
    [("Dr. Rosa Quintero", "Clinical Director"), ("Adam Whitlock", "Patient Services Manager")],
    [("Tariq Hussain", "Installations Manager"), ("Ingrid Falk", "Customer Care Lead")],
    [("Naomi Fisher", "Claims Team Lead"), ("Viktor Sokolov", "Systems Administrator")],
    [("Dara Keane", "Membership Secretary"), ("Josh Pender", "Coaching Coordinator")],
    [("Amara Diallo", "Office Administrator"), ("Gareth Lloyd", "Head of IT")],
    [("Stefan Kruger", "Workshop Manager"), ("Lena Vogel", "Sales Coordinator")],
    [("Olu Bankole", "Sales Designer"), ("Hazel Whitcombe", "Studio Assistant")],
    [("Brian Kowalski", "Office Manager"), ("Delia Cruz", "Scheduler")],
    [("Kofi Mensah", "Fulfilment Lead"), ("Astrid Nyberg", "Customer Support Lead")],
    [("Rhys Davies", "Paralegal"), ("Imani Clarke", "Practice Manager")],
    [("Gwen Sutter", "Production Planner"), ("Hector Alvarez", "Finance Clerk")],
]

# Which kinds of problem each industry tends to raise, with weights.
CATEGORY_WEIGHTS = {
    "Hospitality": {"booking": 5, "network": 2, "plan": 1, "general": 1},
    "Construction": {"network": 2, "plan": 2, "general": 3, "ordering": 1},
    "Healthcare": {"portal": 5, "network": 2, "plan": 1, "general": 1},
    "Food and drink": {"ordering": 5, "network": 1, "plan": 1, "general": 1},
    "Logistics": {"network": 3, "ordering": 2, "plan": 1, "general": 2},
    "Professional services": {"network": 2, "plan": 2, "general": 3, "portal": 1},
    "Real estate": {"booking": 2, "portal": 2, "network": 1, "general": 2},
    "Energy": {"portal": 2, "network": 2, "plan": 1, "general": 2},
    "Financial services": {"portal": 2, "network": 3, "plan": 2, "general": 1},
    "Education and leisure": {"booking": 4, "portal": 2, "network": 2, "general": 1},
    "Manufacturing": {"ordering": 3, "network": 3, "plan": 1, "general": 1},
    "Retail": {"ordering": 5, "network": 1, "plan": 1, "general": 1},
}

# (subject, what the customer wrote)
TICKET_TEXT = {
    "booking": [
        ("Double bookings appearing for Saturday evening", "We had two parties booked into the same table on Saturday. It has happened three times this month and the front desk is losing patience."),
        ("Booking confirmation emails not reaching guests", "Several guests have told us they never got their confirmation. We can see the bookings in the system but nothing seems to have been sent."),
        ("Calendar view shows the wrong week after the clocks changed", "The booking calendar is an hour out for anything after the clock change, so check-in times look wrong."),
        ("Cannot add a deposit to an existing booking", "When I try to take a deposit on a booking made last week, the button is greyed out. New bookings are fine."),
        ("Online booking form is slow to load", "Customers say the booking page takes more than ten seconds to load on their phones."),
        ("Need a second booking calendar for the new room", "We are opening a second room next month and need its own calendar with separate opening hours."),
        ("Cancellation policy text is out of date on the booking page", "The booking page still shows our old 48 hour policy. We changed it to 24 hours in the spring."),
        ("Booking widget will not display on our website", "Since our website was updated the booking widget shows a blank box."),
    ],
    "ordering": [
        ("Online orders not printing in the kitchen", "Orders come in on the tablet but the kitchen printer stays silent. We have been writing tickets by hand."),
        ("Customers charged twice at checkout", "Two customers have emailed to say they were charged twice for one order. Both orders look single in our list."),
        ("Collection time slots are missing for Sunday", "Sunday has no collection slots at all, even though we are open from ten."),
        ("Product photos not showing on the order page", "Half of our product images show a grey box on the ordering page."),
        ("Discount code stopped working", "The spring discount code says it is invalid. It should run until the end of the month."),
        ("Stock count goes negative after a sale", "A few items are showing minus numbers in stock after sales. It looks like the count is taken twice."),
        ("Delivery postcode checker rejects valid addresses", "The postcode checker refuses addresses that are inside our delivery area."),
        ("Need to add a gluten free filter to the menu", "Customers keep asking for a way to filter the menu. Can this be added?"),
    ],
    "portal": [
        ("Patients locked out of the portal after password reset", "Several patients reset their password and are still told it is wrong. Our reception team is taking a lot of calls."),
        ("Appointment reminders sent at the wrong time", "Reminders are going out at 3 in the morning. They should go at 6 the evening before."),
        ("Test results page shows another patient's name", "A patient said the heading of their results page showed a different name. Please look at this urgently."),
        ("Cannot upload referral letters", "Uploading a PDF referral fails with an error that just says 'something went wrong'."),
        ("Portal login page shows an expired certificate warning", "Browsers warn that the site is not secure when patients open the login page."),
        ("Add a second language to the portal", "A growing number of our patients would prefer Spanish. Is that possible?"),
        ("Prescription request form loses the notes field", "Anything typed in the notes box is gone when the request arrives."),
        ("Portal is very slow on Monday mornings", "Pages take a long time to open between 8 and 10 on Mondays."),
    ],
    "network": [
        ("Wi-Fi drops every afternoon in the back office", "The Wi-Fi in the back office cuts out most afternoons for a few minutes. Video calls are suffering."),
        ("Printer on the network is not found by new laptops", "Two new laptops cannot see the shared printer. Older laptops are fine."),
        ("Internet down at the main site", "Our internet has been down since this morning. The router lights look normal."),
        ("VPN connection fails for staff working from home", "Three people cannot connect to the VPN since yesterday. They get a timeout."),
        ("Slow file server on shared drive", "Opening files from the shared drive takes a minute or more."),
        ("Need a guest Wi-Fi network separate from staff", "We want visitors on a separate network that cannot reach our files."),
        ("Backup job reported an error overnight", "We got an email saying last night's backup failed. Is our data safe?"),
        ("Firewall blocking our card payment terminal", "The card terminal says it cannot connect since the firewall update on Tuesday."),
    ],
    "plan": [
        ("Question about what our support plan covers", "Could you confirm whether on-site visits are part of our current support plan?"),
        ("Renewal quote for next year's support plan", "Our plan is due for renewal in a few weeks. Can you send the quote with the options?"),
        ("Upgrade to the plan with faster response times", "We have had a couple of urgent problems this year and would like a faster response. What are the options?"),
        ("Invoice shows the wrong number of users", "The latest invoice bills us for 14 users but we only have 11."),
        ("Add two new staff members to our support contact list", "Please add Rosa and Mehmet as people who may contact support."),
        ("Quarterly review meeting request", "Could we book a review of the last quarter's tickets with someone from the team?"),
    ],
    "general": [
        ("New starter needs an account and laptop setup", "We have a new person joining on Monday and need an account, email and a laptop ready."),
        ("Leaver's account still active", "A member of staff left last month and their account still works. Please switch it off."),
        ("Email going to spam for some recipients", "Some of our customers say our emails land in their junk folder."),
        ("Shared mailbox permissions need changing", "Please give Anna access to the info mailbox and remove Mark."),
        ("Software licence about to expire", "We got a warning that our design software licence expires next week."),
        ("Laptop battery draining very fast", "My laptop only lasts about an hour now. It is about three years old."),
        ("Training session for the team on the new system", "Could someone run a half hour session for the team on the new system?"),
        ("Request for a copy of last year's service report", "We need last year's service report for our auditors."),
    ],
}

REPLY_FIRST = [
    "Thanks for getting in touch. I am looking into this now and will update you shortly.",
    "Hello, thanks for letting us know. I have picked this up and started checking.",
    "Thanks for the details. I can see what you describe and I am working on it.",
    "Thanks for raising this. I have a first idea of the cause and will confirm once I have tested it.",
]
CUSTOMER_FOLLOWUP = [
    "Thanks. We tried that and it is still happening.",
    "That helps, thank you. Please let me know when it is done.",
    "I have sent over the screenshots you asked for.",
    "Quick update from our side: it seems to happen only on the afternoon shift.",
]
TEAM_FOLLOWUP = [
    "I have made a change on our side. Could you try again and tell me what you see?",
    "I need a few more details before I can go further. Could you let me know when it started?",
    "I have found the likely cause and I am applying a fix now.",
]
INTERNAL_NOTES = [
    "Checked the logs, nothing unusual before the first report.",
    "Customer is on the standard plan. No on-site visit included.",
    "Possibly the same cause as an earlier ticket from another customer. Keeping an eye on it.",
    "Spoke to the customer by phone. They are happy to wait until tomorrow.",
]
REPLY_SOLVED = [
    "This is now fixed. Please let us know if you see it again.",
    "All done. I have checked it on our side and it looks good.",
    "We have resolved this and I am marking the ticket as solved.",
    "Sorted. If anything looks wrong over the next few days, reply here and we will reopen it.",
]


RATING_COMMENTS = {
    5: [
        "Fixed quickly and explained clearly. Thank you.",
        "Exactly what we needed, and the same day.",
        "Very helpful, nothing more to add.",
        "Great service as always.",
    ],
    4: [
        "Sorted in the end. A quicker first answer would have been nice.",
        "Good help, and the fix has held so far.",
        "Clear explanation, thank you.",
    ],
    3: [
        "It works now, but it took a few rounds of emails.",
        "Okay. We had to chase for an update.",
    ],
    2: [
        "Too slow, and we had to explain the problem twice.",
        "The fix only worked for a day.",
    ],
    1: [
        "Still not properly fixed. We expected more.",
    ],
}
