"""Creates the synthetic data: education partners and their applicants (fixed seed, so it is always the same)."""
import csv, random, datetime as dt
random.seed(7)
STAGES = ["enquiry", "applied", "offer", "deposit", "enrolled"]
# partner_id, name, type, country, owner, last_contact, profile:(applicants per intake, p(apply), p(offer), p(deposit), p(enrol)) per intake
P = [
 ("P01", "Saigon Bridge Education", "agent", "VN", "Lena", "2026-11-24", [(22,.75,.80,.70,.90),(26,.78,.82,.72,.92),(24,.75,.8,.7,.9)]),
 ("P02", "Hanoi Study Link", "agent", "VN", "Lena", "2026-11-18", [(10,.70,.80,.65,.90),(12,.72,.80,.68,.90),(11,.7,.8,.65,.9)]),
 ("P03", "Mehta Education Consultants", "agent", "IN", "Jonas", "2026-11-26", [(40,.55,.60,.35,.80),(44,.55,.58,.33,.80),(42,.55,.6,.35,.8)]),
 ("P04", "Bright Futures Overseas", "agent", "IN", "Jonas", "2026-10-28", [(30,.60,.60,.40,.85),(34,.58,.50,.28,.75),(30,.6,.55,.35,.8)]),
 ("P05", "Lagos Study Hub", "agent", "NG", "Lena", "2026-11-20", [(28,.50,.50,.30,.70),(30,.52,.50,.30,.70),(30,.5,.5,.3,.7)]),
 ("P06", "Accra Edu Link", "agent", "GH", "Jonas", "2026-11-02", [(12,.65,.70,.55,.85),(14,.65,.72,.55,.85),(16,.65,.7,.55,.85)]),
 ("P07", "Anatolia Akademi", "language school", "TR", "Lena", "2026-11-25", [(14,.70,.75,.60,.90),(15,.70,.75,.60,.90),(14,.7,.75,.6,.9)]),
 ("P08", "Casablanca Langues", "language school", "MA", "Jonas", "2026-11-12", [(8,.60,.70,.50,.85),(9,.62,.70,.50,.85),(8,.6,.7,.5,.85)]),
 ("P09", "Cairo Learning Gate", "agent", "EG", "Lena", "2026-11-09", [(16,.55,.55,.40,.80),(18,.55,.55,.40,.80),(16,.55,.55,.4,.8)]),
 ("P10", "Lahore Global Pathways", "agent", "PK", "Jonas", "2026-10-30", [(20,.50,.45,.25,.75),(22,.50,.45,.25,.75),(24,.5,.45,.25,.75)]),
 ("P11", "Dhaka Career Bridge", "sales associate", "BD", "Lena", "2026-11-22", [(10,.55,.55,.40,.80),(12,.55,.55,.40,.80),(12,.55,.55,.4,.8)]),
 ("P12", "Bogotá Estudia Afuera", "sales associate", "CO", "Jonas", "2026-11-16", [(6,.70,.80,.70,.90),(7,.70,.80,.70,.90),(8,.7,.8,.7,.9)]),
 ("P13", "Nairobi Study Abroad", "agent", "KE", "Lena", "2026-11-27", [(9,.60,.60,.45,.80),(10,.60,.60,.45,.80),(10,.6,.6,.45,.8)]),
 ("P14", "São Paulo Intercâmbio", "language school", "BR", "Jonas", "2026-11-05", [(7,.65,.70,.55,.85),(8,.65,.70,.55,.85),(8,.65,.7,.55,.85)]),
 ("P15", "Jakarta Edu Partners", "agent", "ID", "Lena", "2026-11-19", [(0,0,0,0,0),(5,.60,.70,.55,.85),(9,.6,.7,.55,.85)]),
 ("P16", "Tashkent Study Center", "agent", "UZ", "Jonas", "2026-11-21", [(0,0,0,0,0),(0,0,0,0,0),(7,.6,.7,.5,.85)]),
]
INTAKES = [("2026-04", "2025-10-01", "done"), ("2026-10", "2026-04-01", "done"), ("2027-04", "2026-09-15", "open")]
NAMES = {  # first names, last names per country (fictional people)
 "VN": (["Lan","Minh","Anh","Tuan","Linh","Huong","Duc"], ["Nguyen","Tran","Le","Pham","Hoang"]),
 "IN": (["Rahul","Priya","Arjun","Ravi","Sneha","Ananya","Karan"], ["Sharma","Patel","Mehta","Iyer","Reddy","Singh"]),
 "NG": (["Chinedu","Amina","Emeka","Zainab","Tunde"], ["Okafor","Bello","Adeyemi","Eze","Ibrahim"]),
 "GH": (["Kwame","Ama","Kofi","Akosua","Yaw"], ["Mensah","Owusu","Boateng","Asante"]),
 "TR": (["Elif","Mehmet","Zeynep","Emre","Ayse"], ["Yilmaz","Demir","Kaya","Sahin"]),
 "MA": (["Youssef","Salma","Imane","Hamza"], ["El Amrani","Benali","Tazi","Alaoui"]),
 "EG": (["Omar","Nour","Mariam","Ahmed"], ["Hassan","Ibrahim","Mostafa","Saleh"]),
 "PK": (["Ali","Ayesha","Bilal","Hira"], ["Khan","Raza","Qureshi","Malik"]),
 "BD": (["Rafi","Nusrat","Tanvir","Sadia"], ["Hossain","Rahman","Islam","Chowdhury"]),
 "CO": (["Camila","Mateo","Valentina","Santiago"], ["Gomez","Rodriguez","Lopez","Martinez"]),
 "KE": (["Wanjiru","Brian","Achieng","Kevin"], ["Kamau","Otieno","Mwangi","Njoroge"]),
 "BR": (["Lucas","Beatriz","Gabriel","Larissa"], ["Silva","Costa","Oliveira","Souza"]),
 "ID": (["Putri","Budi","Dewi","Rizky"], ["Santoso","Wijaya","Pratama","Saputra"]),
 "UZ": (["Aziz","Dilnoza","Jasur","Madina"], ["Karimov","Rashidova","Yusupov","Tursunova"]),
}
PROGRAMMES = ["M.Sc. Business Management", "MBA", "M.Sc. Data Analytics & AI", "B.Sc. International Business"]
rows, n = [], 0
for pi, (pid, name, typ, cc, owner, last, prof) in enumerate(P):
    for (intake, start, state), (count, pa, po, pd, pe) in zip(INTAKES, prof):
        for k in range(count):
            n += 1
            first, lastn = random.choice(NAMES[cc][0]), random.choice(NAMES[cc][1])
            d0 = dt.date.fromisoformat(start) + dt.timedelta(days=random.randint(0, 70))
            reached = 0
            for p in (pa, po, pd, pe):
                if random.random() < p: reached += 1
                else: break
            if state == "done":
                status = "enrolled" if reached == 4 else "lost"
            else:  # upcoming intake, snapshot in November: each applicant is somewhere on the way to their final stage
                final = reached
                current = min(final, random.choice([0, 1, 1, 2, 2, 3]))
                status = "lost" if (final < 4 and current == final and random.random() < 0.5) else "open"
                reached = min(current, 3)
            rows.append(dict(applicant_id=f"A{n:04d}", partner_id=pid, first_name=first, last_name=lastn,
                email=f"{first}.{lastn}{n}@mail.example".lower().replace(" ", ""), country=cc,
                programme=random.choice(PROGRAMMES), intake=intake, stage=STAGES[reached], status=status,
                created=d0.isoformat()))
# planted data problems
def add(base, **kw):
    global n; n += 1; r = dict(base); r.update(kw); r["applicant_id"] = f"A{n:04d}"; rows.append(r); return r["applicant_id"]
open_ = [r for r in rows if r["intake"] == "2027-04" and r["status"] == "open"]
later = r_ = lambda r: (dt.date.fromisoformat(r["created"]) + dt.timedelta(days=6)).isoformat()   # second partner registers the student 6 days later
src1 = next(r for r in open_ if r["partner_id"] == "P03"); dup1 = add(src1, partner_id="P04", created=later(src1))                      # same student via 2 agents (IN)
src2 = next(r for r in open_ if r["partner_id"] == "P01"); dup2 = add(src2, partner_id="P02", created=later(src2))                      # (VN)
src3 = next(r for r in open_ if r["partner_id"] == "P05"); dup3 = add(src3, partner_id="P06", email=src3["email"].upper(), created=later(src3))  # same email, capitals
bad1 = add(open_[5], email="madina.yusupov.mail.example", first_name="Madina", last_name="Yusupov", partner_id="P16", country="UZ")
bad2 = add(open_[9], email="", first_name="Brian", last_name="Otieno", partner_id="P13", country="KE")
bad3 = add(open_[12], programme="", first_name="Putri", last_name="Santoso", partner_id="P15", country="ID", email="putri.santoso.x@mail.example")
for r in rows:
    if r["applicant_id"] in (bad1, bad2, bad3): r["intake"], r["status"] = "2027-04", "open"
# why applicants stopped (separate random generator, so the main numbers stay the same)
rr = random.Random(99)
REASONS = {
 "enquiry": [("no reply after first contact", 5), ("chose another university", 2), ("only collecting information", 3)],
 "applied": [("documents incomplete", 5), ("did not meet admission requirements", 3), ("withdrew application", 2)],
 "offer":   [("tuition fee too high", 4), ("visa concerns", 3), ("chose another university", 3), ("no reply after offer", 2)],
 "deposit": [("visa refused", 6), ("deferred to a later intake", 3), ("personal reasons", 1)],
}
BIAS = {("IN", "offer"): {"tuition fee too high": 9, "visa concerns": 5}, ("PK", "offer"): {"tuition fee too high": 7, "visa concerns": 5},
        ("NG", "offer"): {"visa concerns": 8}, ("NG", "deposit"): {"visa refused": 12}, ("EG", "offer"): {"tuition fee too high": 6}}
for r in rows:
    if r["status"] == "lost":
        opts = REASONS[r["stage"]]; b = BIAS.get((r["country"], r["stage"]), {})
        r["lost_reason"] = rr.choices([o for o, _ in opts], weights=[b.get(o, w) for o, w in opts])[0]
    else:
        r["lost_reason"] = ""
fields = ["applicant_id","partner_id","first_name","last_name","email","country","programme","intake","stage","status","lost_reason","created"]
with open("data/applicants.csv","w",newline="",encoding="utf-8") as f:
    w = csv.DictWriter(f, fields); w.writeheader(); w.writerows(rows)
with open("data/partners.csv","w",newline="",encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["partner_id","name","type","country","owner","last_contact"])
    for p in P: w.writerow(p[:6])
with open("data/data_issue_key.csv","w",newline="") as f:
    w = csv.writer(f); w.writerow(["applicant_id","expected_issue"])
    for a in (dup1, dup2, dup3): w.writerow([a, "claimed by two partners"])
    w.writerow([bad1, "invalid email"]); w.writerow([bad2, "missing email"]); w.writerow([bad3, "missing programme"])
print(len(rows), "applicants")
