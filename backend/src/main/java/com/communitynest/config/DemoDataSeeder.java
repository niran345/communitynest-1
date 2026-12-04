package com.communitynest.config;

import com.communitynest.accounting.*;
import com.communitynest.amenities.*;
import com.communitynest.announcements.*;
import com.communitynest.auth.Role;
import com.communitynest.auth.User;
import com.communitynest.auth.UserRepository;
import com.communitynest.billing.*;
import com.communitynest.chat.ChatChannel;
import com.communitynest.chat.ChatChannelRepository;
import com.communitynest.community.*;
import com.communitynest.events.CommunityEvent;
import com.communitynest.events.CommunityEventRepository;
import com.communitynest.leasing.Lease;
import com.communitynest.leasing.LeaseRepository;
import com.communitynest.maintenance.MaintenanceRequest;
import com.communitynest.maintenance.MaintenanceRequestRepository;
import com.communitynest.polls.Poll;
import com.communitynest.polls.PollRepository;
import com.communitynest.vehicles.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.*;

/**
 * Loads a realistic demo community ("Maple Ridge") on first start when SEED_DEMO=true.
 * Demo logins (password Demo@12345):
 *   admin@demo.communitynest.app    – community administrator
 *   manager@demo.communitynest.app  – property manager
 *   guard@demo.communitynest.app    – gate security
 *   vendor@demo.communitynest.app   – plumbing contractor
 *   owner@demo.communitynest.app    – landlord (owner statements)
 *   resident@demo.communitynest.app – resident of Unit 101
 */
@Component
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    private static final String PASSWORD = "Demo@12345";

    private final AppProperties props;
    private final CommunityRepo communities;
    private final UnitRepository units;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final AmenityRepository amenities;
    private final AnnouncementRepository announcements;
    private final VehicleRepository vehicles;
    private final ParkingSpaceRepository spaces;
    private final InvoiceRepository invoices;
    private final PaymentRepository payments;
    private final MaintenanceRequestRepository requests;
    private final VendorRepository vendors;
    private final ExpenseRepository expenses;
    private final BudgetRepository budgets;
    private final LeaseRepository leases;
    private final PollRepository polls;
    private final CommunityEventRepository events;
    private final ChatChannelRepository channels;

    public DemoDataSeeder(AppProperties props, CommunityRepo communities, UnitRepository units, UserRepository users,
                          PasswordEncoder encoder, AmenityRepository amenities, AnnouncementRepository announcements,
                          VehicleRepository vehicles, ParkingSpaceRepository spaces, InvoiceRepository invoices,
                          PaymentRepository payments, MaintenanceRequestRepository requests, VendorRepository vendors,
                          ExpenseRepository expenses, BudgetRepository budgets, LeaseRepository leases,
                          PollRepository polls, CommunityEventRepository events, ChatChannelRepository channels) {
        this.props = props;
        this.communities = communities;
        this.units = units;
        this.users = users;
        this.encoder = encoder;
        this.amenities = amenities;
        this.announcements = announcements;
        this.vehicles = vehicles;
        this.spaces = spaces;
        this.invoices = invoices;
        this.payments = payments;
        this.requests = requests;
        this.vendors = vendors;
        this.expenses = expenses;
        this.budgets = budgets;
        this.leases = leases;
        this.polls = polls;
        this.events = events;
        this.channels = channels;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!props.seedDemo() || communities.count() > 0) return;
        log.info("Seeding demo community 'Maple Ridge'…");
        String hash = encoder.encode(PASSWORD);
        Random rnd = new Random(42);

        Community c = new Community();
        c.setName("Maple Ridge Community");
        c.setType(Community.Type.MIXED);
        c.setAddressLine("100 Maple Ridge Pkwy");
        c.setCity("Austin");
        c.setState("TX");
        c.setZip("78701");
        c.setTimezone("America/Chicago");
        c.setInviteCode("MAPLE2026");
        c.setContactEmail("office@mapleridge.example");
        c.setContactPhone("(512) 555-0100");
        c.setDefaultDuesCents(28500);
        communities.save(c);
        Long cid = c.getId();

        // units: 3 buildings x 12 condos + 12 townhomes + 2 short-stay guest suites
        List<Unit> all = new ArrayList<>();
        for (String b : List.of("Bldg A", "Bldg B", "Bldg C")) {
            for (int i = 1; i <= 12; i++) {
                Unit u = unit(cid, b, String.valueOf(100 * ((i - 1) / 4 + 1) + ((i - 1) % 4) + 1), "CONDO");
                u.setOccupancy(i % 5 == 0 ? "RENTED" : "OWNER_OCCUPIED");
                all.add(u);
            }
        }
        for (int i = 1; i <= 12; i++) all.add(unit(cid, "", (200 + i) + " Maple Ln", "TOWNHOME"));
        Unit suite1 = unit(cid, "Clubhouse", "Guest Suite 1", "APARTMENT");
        suite1.setShortStay(true);
        suite1.setNightlyRateCents(12900);
        suite1.setCleaningFeeCents(4500);
        suite1.setLodgingTaxBps(1500);
        Unit suite2 = unit(cid, "Clubhouse", "Guest Suite 2", "APARTMENT");
        suite2.setShortStay(true);
        suite2.setNightlyRateCents(14900);
        suite2.setCleaningFeeCents(4500);
        suite2.setLodgingTaxBps(1500);
        all.add(suite1);
        all.add(suite2);
        units.saveAll(all);
        Unit home = all.get(0);

        User admin = user(cid, "admin", "Grace", "Holloway", Role.ADMIN, null, hash);
        user(cid, "manager", "Marcus", "Reed", Role.MANAGER, null, hash);
        User guard = user(cid, "guard", "Luis", "Ortega", Role.SECURITY, null, hash);
        User vendorUser = user(cid, "vendor", "Pat", "Kowalski", Role.VENDOR, null, hash);
        User owner = user(cid, "owner", "Diane", "Whitaker", Role.OWNER, null, hash);
        User resident = user(cid, "resident", "Jordan", "Miller", Role.RESIDENT, home.getId(), hash);
        resident.setPhone("(512) 555-0142");
        String[] first = {"Ava", "Liam", "Sophia", "Noah", "Mia", "Ethan", "Emma", "Lucas", "Olivia", "Mason", "Chloe",
                "James", "Harper", "Benjamin", "Ella", "Henry", "Aria", "Daniel", "Zoe", "Samuel"};
        String[] last = {"Johnson", "Garcia", "Patel", "Nguyen", "Smith", "Brown", "Davis", "Martinez", "Lee", "Wilson",
                "Anderson", "Thomas", "Moore", "Clark", "Lewis", "Young", "Walker", "Hall", "Allen", "King"};
        for (int i = 1; i < all.size() - 2; i++) {
            User u = new User();
            u.setCommunityId(cid);
            u.setFirstName(first[i % first.length]);
            u.setLastName(last[(i * 7) % last.length]);
            u.setEmail("resident" + i + "@demo.communitynest.app");
            u.setRole(Role.RESIDENT);
            u.setUnitId(all.get(i).getId());
            u.setResidentType("RENTED".equals(all.get(i).getOccupancy()) ? "TENANT" : "OWNER");
            u.setPasswordHash(hash);
            u.setNotifyEmail(false);
            users.save(u);
        }
        // owner (landlord) owns the rented units
        all.stream().filter(u -> "RENTED".equals(u.getOccupancy())).forEach(u -> u.setOwnerUserId(owner.getId()));

        // a lease on a rented unit
        Unit rented = all.stream().filter(u -> "RENTED".equals(u.getOccupancy())).findFirst().orElseThrow();
        Lease lease = new Lease();
        lease.setCommunityId(cid);
        lease.setUnitId(rented.getId());
        lease.setTenantNames("Ethan Nguyen, Chloe Nguyen");
        lease.setStartDate(LocalDate.now().minusMonths(10).withDayOfMonth(1));
        lease.setEndDate(lease.getStartDate().plusYears(1).minusDays(1));
        lease.setRentCents(195000);
        lease.setDepositCents(195000);
        lease.setSignatureStatus("SIGNED");
        leases.save(lease);

        // amenities
        amenity(cid, "Resort Pool", "POOL", 40, 0, "Pool hours 7am–9pm. No glass. Children under 14 must be supervised.");
        amenity(cid, "Clubhouse Party Room", "PARTY_ROOM", 60, 7500, "Clean-up by 11pm. $200 deposit for events over 30 guests.");
        amenity(cid, "Fitness Center", "GYM", 12, 0, "24/7 access with fob. Wipe down equipment after use.");
        amenity(cid, "Pickleball Court", "PICKLEBALL", 4, 0, "90-minute max when others are waiting.");
        amenity(cid, "EV Charger – Lot A", "EV_CHARGER", 1, 500, "Move your car when charging completes. $5 per session.");

        // parking
        for (int i = 1; i <= 20; i++) {
            ParkingSpace s = new ParkingSpace();
            s.setCommunityId(cid);
            s.setLabel((i <= 14 ? "A-" : "V-") + String.format("%02d", i));
            s.setType(i <= 12 ? "ASSIGNED" : i <= 14 ? "EV" : "VISITOR");
            s.setLot(i <= 14 ? "Lot A" : "Visitor lot");
            if (i <= 12) {
                s.setAssignedUnitId(all.get(i - 1).getId());
                s.setStatus("OCCUPIED");
            }
            spaces.save(s);
        }
        String[][] cars = {{"Toyota", "RAV4", "Silver"}, {"Honda", "Civic", "Blue"}, {"Tesla", "Model Y", "White"},
                {"Ford", "F-150", "Black"}, {"Subaru", "Outback", "Green"}, {"Chevrolet", "Equinox", "Red"}};
        for (int i = 0; i < 30; i++) {
            Vehicle v = new Vehicle();
            v.setCommunityId(cid);
            v.setUnitId(all.get(i % (all.size() - 2)).getId());
            String[] car = cars[i % cars.length];
            v.setMake(car[0]);
            v.setModel(car[1]);
            v.setColor(car[2]);
            v.setYear(2016 + i % 9);
            v.setElectric("Tesla".equals(car[0]));
            v.setPlate(String.format("%s%c%c%04d", i % 2 == 0 ? "T" : "K", (char) ('A' + i % 26), (char) ('B' + i % 24), 1000 + i * 37));
            v.setPlateState("TX");
            v.setPermitNumber("P26-" + String.format("%05d", i + 1));
            v.setPermitExpires(LocalDate.now().plusMonths(6 + i % 6));
            v.setOwnerUserId(i == 0 ? resident.getId() : admin.getId());
            vehicles.save(v);
        }

        // billing: last 3 months of dues for every non-suite unit
        for (int m = 2; m >= 0; m--) {
            LocalDate due = LocalDate.now().minusMonths(m).withDayOfMonth(1).plusDays(9);
            for (int i = 0; i < all.size() - 2; i++) {
                Unit u = all.get(i);
                boolean rentedUnit = "RENTED".equals(u.getOccupancy());
                Invoice inv = new Invoice();
                inv.setCommunityId(cid);
                inv.setUnitId(u.getId());
                inv.setDescription((rentedUnit ? "Rent " : "HOA dues ") + due.getMonth().toString().charAt(0)
                        + due.getMonth().toString().substring(1).toLowerCase() + " " + due.getYear());
                inv.setCategory(rentedUnit ? "RENT" : "DUES");
                inv.setAmountCents(rentedUnit ? 195000 : 28500);
                inv.setDueDate(due);
                inv.setSourceType("RECURRING");
                invoices.save(inv);
                inv.setNumber("INV-" + due.getYear() + "-" + String.format("%06d", inv.getId()));
                boolean paid = m > 0 ? rnd.nextInt(10) < 9 : rnd.nextInt(10) < 6;
                if (paid) {
                    Payment p = new Payment();
                    p.setCommunityId(cid);
                    p.setInvoiceId(inv.getId());
                    p.setUnitId(u.getId());
                    p.setAmountCents(inv.getAmountCents());
                    p.setMethod(rnd.nextBoolean() ? "CARD" : "ACH");
                    p.setPaidAt(due.minusDays(rnd.nextInt(8)).atTime(10, 0).atZone(ZoneId.systemDefault()).toInstant());
                    payments.save(p);
                    inv.setPaidCents(inv.getAmountCents());
                    inv.setStatus("PAID");
                } else if (due.isBefore(LocalDate.now())) {
                    inv.setStatus("OVERDUE");
                }
            }
        }

        // vendors, requests, expenses, budget
        Vendor plumber = vendor(cid, "Lone Star Plumbing Co.", "PLUMBING", vendorUser.getId());
        Vendor green = vendor(cid, "GreenScape Landscaping", "LANDSCAPING", null);
        vendor(cid, "Capital HVAC Services", "HVAC", null);
        vendor(cid, "Hill Country Towing", "TOWING", null);
        request(cid, resident.getId(), home.getId(), "Kitchen sink leaking under cabinet", "PLUMBING", "HIGH", "ASSIGNED", plumber);
        request(cid, admin.getId(), null, "Pool gate latch not closing", "COMMON_AREA", "EMERGENCY", "OPEN", null);
        request(cid, admin.getId(), null, "Sprinkler head broken near Bldg B", "LANDSCAPING", "NORMAL", "IN_PROGRESS", green);
        request(cid, resident.getId(), home.getId(), "Hallway light flickering", "ELECTRICAL", "LOW", "RESOLVED", null);
        String[][] exp = {{"LANDSCAPING", "420000"}, {"UTILITIES", "310000"}, {"INSURANCE", "980000"}, {"REPAIRS", "145000"},
                {"MANAGEMENT", "350000"}, {"SECURITY", "520000"}, {"CLEANING", "88000"}};
        for (int m = 2; m >= 0; m--) {
            for (String[] e : exp) {
                Expense x = new Expense();
                x.setCommunityId(cid);
                x.setDate(LocalDate.now().minusMonths(m).withDayOfMonth(5));
                x.setCategory(e[0]);
                x.setAmountCents(Long.parseLong(e[1]) / ("INSURANCE".equals(e[0]) ? 3 : 1) / 10);
                x.setDescription(e[0].charAt(0) + e[0].substring(1).toLowerCase() + " – monthly");
                if ("LANDSCAPING".equals(e[0])) x.setVendorId(green.getId());
                expenses.save(x);
            }
        }
        int year = LocalDate.now().getYear();
        for (String[] e : exp) {
            Budget b = new Budget();
            b.setCommunityId(cid);
            b.setFiscalYear(year);
            b.setCategory(e[0]);
            b.setAnnualAmountCents(Long.parseLong(e[1]) * 12 / 10);
            budgets.save(b);
        }
        Budget inc = new Budget();
        inc.setCommunityId(cid);
        inc.setFiscalYear(year);
        inc.setKind("INCOME");
        inc.setCategory("DUES");
        inc.setAnnualAmountCents(28500L * 41 * 12);
        budgets.save(inc);

        // communication
        announcement(cid, admin.getId(), "Pool resurfacing Mar 3–7", "The resort pool will be closed for resurfacing. The fitness center stays open.", "IMPORTANT", true);
        announcement(cid, admin.getId(), "New visitor parking rules", "Visitor permits are now limited to 72 hours. Create passes in the app under Visitors.", "NORMAL", false);
        announcement(cid, admin.getId(), "Annual meeting – vote on 2027 budget", "Please cast your vote in the app before the meeting.", "NORMAL", false);
        Poll p = new Poll();
        p.setCommunityId(cid);
        p.setTitle("Approve the 2027 operating budget?");
        p.setKind("BUDGET_APPROVAL");
        p.setOptions(new ArrayList<>(List.of("Approve", "Reject", "Abstain")));
        p.setClosesAt(LocalDateTime.now().plusDays(14));
        p.setQuorumPercent(25);
        polls.save(p);
        event(cid, "Fall Food Truck Night", "SOCIAL", "Clubhouse lawn", LocalDateTime.now().plusDays(6).withHour(18).withMinute(0));
        event(cid, "Board Meeting", "BOARD_MEETING", "Clubhouse + Zoom", LocalDateTime.now().plusDays(12).withHour(19).withMinute(0));
        for (String[] ch : new String[][]{{"General", "COMMUNITY"}, {"Board", "BOARD"}, {"Staff", "STAFF"}}) {
            ChatChannel cc = new ChatChannel();
            cc.setCommunityId(cid);
            cc.setName(ch[0]);
            cc.setType(ch[1]);
            channels.save(cc);
        }
        log.info("Demo community ready. Sign in as admin@demo.communitynest.app / {}", PASSWORD);
        Objects.requireNonNull(guard);
    }

    // ------------------------------------------------------------ helpers

    private Unit unit(Long cid, String building, String number, String type) {
        Unit u = new Unit();
        u.setCommunityId(cid);
        u.setBuilding(building);
        u.setNumber(number);
        u.setUnitType(type);
        u.setBedrooms(type.equals("TOWNHOME") ? 3 : 2);
        return u;
    }

    private User user(Long cid, String key, String first, String last, Role role, Long unitId, String hash) {
        User u = new User();
        u.setCommunityId(cid);
        u.setEmail(key + "@demo.communitynest.app");
        u.setFirstName(first);
        u.setLastName(last);
        u.setRole(role);
        u.setUnitId(unitId);
        u.setResidentType(role == Role.RESIDENT ? "OWNER" : null);
        u.setPasswordHash(hash);
        u.setNotifyEmail(false);
        return users.save(u);
    }

    private void amenity(Long cid, String name, String kind, int cap, long fee, String rules) {
        Amenity a = new Amenity();
        a.setCommunityId(cid);
        a.setName(name);
        a.setKind(kind);
        a.setCapacity(cap);
        a.setFeeCents(fee);
        a.setRules(rules);
        a.setMaxHoursPerBooking("PARTY_ROOM".equals(kind) ? 5 : 3);
        if ("GYM".equals(kind) || "EV_CHARGER".equals(kind)) {
            a.setOpensAt(LocalTime.MIN);
            a.setClosesAt(LocalTime.of(23, 59));
            a.setMaxHoursPerBooking(4);
        }
        amenities.save(a);
    }

    private Vendor vendor(Long cid, String name, String trade, Long userId) {
        Vendor v = new Vendor();
        v.setCommunityId(cid);
        v.setName(name);
        v.setTrade(trade);
        v.setUserId(userId);
        v.setPhone("(512) 555-01" + (10 + name.length()));
        v.setInsuranceExpiry(LocalDate.now().plusMonths(8));
        v.setW9OnFile(true);
        return vendors.save(v);
    }

    private void request(Long cid, Long owner, Long unitId, String title, String cat, String prio, String status, Vendor v) {
        MaintenanceRequest r = new MaintenanceRequest();
        r.setCommunityId(cid);
        r.setOwnerUserId(owner);
        r.setUnitId(unitId);
        r.setTitle(title);
        r.setCategory(cat);
        r.setPriority(prio);
        r.setStatus(status);
        if (v != null) {
            r.setVendorId(v.getId());
            r.setVendorUserId(v.getUserId());
        }
        requests.save(r);
    }

    private void announcement(Long cid, Long author, String title, String body, String prio, boolean pinned) {
        Announcement a = new Announcement();
        a.setCommunityId(cid);
        a.setAuthorUserId(author);
        a.setTitle(title);
        a.setBody(body);
        a.setPriority(prio);
        a.setPinned(pinned);
        announcements.save(a);
    }

    private void event(Long cid, String title, String cat, String where, LocalDateTime at) {
        CommunityEvent e = new CommunityEvent();
        e.setCommunityId(cid);
        e.setTitle(title);
        e.setCategory(cat);
        e.setLocation(where);
        e.setStartsAt(at);
        e.setEndsAt(at.plusHours(2));
        events.save(e);
    }
}
