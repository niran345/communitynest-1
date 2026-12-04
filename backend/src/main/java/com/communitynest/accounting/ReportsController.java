package com.communitynest.accounting;

import com.communitynest.auth.CurrentUser;
import com.communitynest.auth.User;
import com.communitynest.auth.UserRepository;
import com.communitynest.billing.Invoice;
import com.communitynest.billing.InvoiceRepository;
import com.communitynest.billing.Payment;
import com.communitynest.billing.PaymentRepository;
import com.communitynest.common.ApiException;
import com.communitynest.community.Unit;
import com.communitynest.community.UnitRepository;
import com.communitynest.integrations.AuditService;
import com.communitynest.leasing.Lease;
import com.communitynest.leasing.LeaseRepository;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Financial reports and accounting exports:
 *  income statement, budget vs actual, receivables aging, rent roll, owner statements,
 *  and CSV exports for QuickBooks Online / Xero / Excel.
 */
@RestController
@RequestMapping("/api/reports")
@Transactional(readOnly = true)
public class ReportsController {

    private final InvoiceRepository invoices;
    private final PaymentRepository payments;
    private final ExpenseRepository expenses;
    private final BudgetRepository budgets;
    private final UnitRepository units;
    private final LeaseRepository leases;
    private final UserRepository users;
    private final AuditService audit;

    public ReportsController(InvoiceRepository invoices, PaymentRepository payments, ExpenseRepository expenses,
                             BudgetRepository budgets, UnitRepository units, LeaseRepository leases,
                             UserRepository users, AuditService audit) {
        this.invoices = invoices;
        this.payments = payments;
        this.expenses = expenses;
        this.budgets = budgets;
        this.units = units;
        this.leases = leases;
        this.users = users;
        this.audit = audit;
    }

    /** Income statement (cash basis): money collected by category minus expenses by category. */
    @GetMapping("/income-statement")
    public Map<String, Object> incomeStatement(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        CurrentUser.requireAdmin();
        Long cid = CurrentUser.communityId();
        Map<String, Long> income = incomeByCategory(cid, from, to, null);
        Map<String, Long> spend = expenses.findAllByCommunityId(cid).stream()
                .filter(e -> !e.getDate().isBefore(from) && !e.getDate().isAfter(to))
                .collect(Collectors.groupingBy(Expense::getCategory, TreeMap::new, Collectors.summingLong(Expense::getAmountCents)));
        long ti = income.values().stream().mapToLong(Long::longValue).sum();
        long te = spend.values().stream().mapToLong(Long::longValue).sum();
        return Map.of("from", from, "to", to, "income", income, "expenses", spend,
                "totalIncomeCents", ti, "totalExpenseCents", te, "netCents", ti - te);
    }

    /** Budget vs actual for a fiscal year (calendar year). */
    @GetMapping("/budget-vs-actual")
    public List<Map<String, Object>> budgetVsActual(@RequestParam int year) {
        Long cid = CurrentUser.communityId();
        LocalDate from = LocalDate.of(year, 1, 1), to = LocalDate.of(year, 12, 31);
        Map<String, Long> actualExp = expenses.findAllByCommunityId(cid).stream()
                .filter(e -> e.getDate().getYear() == year)
                .collect(Collectors.groupingBy(Expense::getCategory, Collectors.summingLong(Expense::getAmountCents)));
        Map<String, Long> actualInc = incomeByCategory(cid, from, to, null);
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Budget b : budgets.findAllByCommunityId(cid)) {
            if (b.getFiscalYear() != year) continue;
            long actual = ("INCOME".equals(b.getKind()) ? actualInc : actualExp).getOrDefault(b.getCategory(), 0L);
            double pct = b.getAnnualAmountCents() == 0 ? 0 : actual * 100.0 / b.getAnnualAmountCents();
            rows.add(Map.of("category", b.getCategory(), "kind", b.getKind(), "budgetCents", b.getAnnualAmountCents(),
                    "actualCents", actual, "varianceCents", b.getAnnualAmountCents() - actual,
                    "percentUsed", Math.round(pct * 10) / 10.0));
        }
        return rows;
    }

    /** Who owes what, bucketed by days past due. */
    @GetMapping("/aging")
    public Map<String, Object> aging() {
        CurrentUser.requireStaff();
        Long cid = CurrentUser.communityId();
        LocalDate today = LocalDate.now();
        Map<Long, Unit> unitMap = units.findAllByCommunityId(cid).stream().collect(Collectors.toMap(Unit::getId, Function.identity()));
        Map<Long, long[]> byUnit = new TreeMap<>();
        long[] totals = new long[5];
        for (Invoice i : invoices.findAllByCommunityId(cid)) {
            if (!List.of("OPEN", "PARTIAL", "OVERDUE").contains(i.getStatus())) continue;
            long days = ChronoUnit.DAYS.between(i.getDueDate(), today);
            int bucket = days <= 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
            long bal = i.balanceCents();
            byUnit.computeIfAbsent(i.getUnitId(), k -> new long[5])[bucket] += bal;
            totals[bucket] += bal;
        }
        List<Map<String, Object>> rows = new ArrayList<>();
        byUnit.forEach((unitId, b) -> {
            Unit u = unitMap.get(unitId);
            rows.add(Map.of("unitId", unitId, "unit", u == null ? "?" : label(u), "currentCents", b[0], "d1_30Cents", b[1],
                    "d31_60Cents", b[2], "d61_90Cents", b[3], "over90Cents", b[4], "totalCents", Arrays.stream(b).sum()));
        });
        rows.sort(Comparator.comparingLong((Map<String, Object> m) -> (Long) m.get("totalCents")).reversed());
        return Map.of("rows", rows, "totals", Map.of("currentCents", totals[0], "d1_30Cents", totals[1], "d31_60Cents", totals[2],
                "d61_90Cents", totals[3], "over90Cents", totals[4], "totalCents", Arrays.stream(totals).sum()));
    }

    /** Rent roll: every unit with its tenant, lease dates, rent and balance. */
    @GetMapping("/rent-roll")
    public List<Map<String, Object>> rentRoll() {
        CurrentUser.requireStaff();
        Long cid = CurrentUser.communityId();
        Map<Long, Lease> active = leases.findAllByCommunityId(cid).stream()
                .filter(l -> List.of("ACTIVE", "NOTICE_GIVEN").contains(l.getStatus()))
                .collect(Collectors.toMap(Lease::getUnitId, Function.identity(), (a, b) -> a.getStartDate().isAfter(b.getStartDate()) ? a : b));
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Unit u : units.findAllByCommunityId(cid)) {
            Lease l = active.get(u.getId());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("unitId", u.getId());
            row.put("unit", label(u));
            row.put("occupancy", l != null ? "LEASED" : u.getOccupancy());
            row.put("tenant", l == null ? "" : Objects.toString(l.getTenantNames(), ""));
            row.put("leaseStart", l == null ? null : l.getStartDate());
            row.put("leaseEnd", l == null ? null : l.getEndDate());
            row.put("rentCents", l == null ? 0 : l.getRentCents());
            row.put("depositCents", l == null ? 0 : l.getDepositCents());
            row.put("balanceCents", invoices.unitBalance(cid, u.getId()));
            rows.add(row);
        }
        return rows;
    }

    /**
     * Owner statement: rent and charges collected for the owner's units, minus unit expenses and the
     * management fee, for the period. Owners can pull their own; staff can pull anyone's.
     */
    @GetMapping("/owner-statement")
    public Map<String, Object> ownerStatement(@RequestParam(required = false) Long ownerUserId,
                                              @RequestParam LocalDate from, @RequestParam LocalDate to,
                                              @RequestParam(defaultValue = "800") int managementFeeBps) {
        Long cid = CurrentUser.communityId();
        Long owner = ownerUserId == null ? CurrentUser.id() : ownerUserId;
        if (!CurrentUser.isStaff() && !owner.equals(CurrentUser.id())) throw ApiException.forbidden();
        User ou = users.findByIdAndCommunityId(owner, cid).orElseThrow(() -> ApiException.notFound("Owner"));
        List<Unit> owned = units.findAllByCommunityId(cid).stream().filter(u -> owner.equals(u.getOwnerUserId())).toList();
        Set<Long> ids = owned.stream().map(Unit::getId).collect(Collectors.toSet());
        Map<String, Long> income = incomeByCategory(cid, from, to, ids);
        List<Expense> exp = expenses.findAllByCommunityId(cid).stream()
                .filter(e -> e.getUnitId() != null && ids.contains(e.getUnitId()))
                .filter(e -> !e.getDate().isBefore(from) && !e.getDate().isAfter(to)).toList();
        long totalIncome = income.values().stream().mapToLong(Long::longValue).sum();
        long totalExp = exp.stream().mapToLong(Expense::getAmountCents).sum();
        long fee = totalIncome * managementFeeBps / 10_000;
        return Map.of("owner", ou.fullName(), "units", owned.stream().map(this::label).toList(), "from", from, "to", to,
                "income", income, "expenses", exp, "totalIncomeCents", totalIncome, "totalExpenseCents", totalExp,
                "managementFeeCents", fee, "netToOwnerCents", totalIncome - totalExp - fee);
    }

    // ------------------------------------------------------------ CSV exports

    /**
     * CSV exports. type = invoices | payments | expenses | journal.
     * "journal" is a double-entry journal (Date, JournalNo, Account, Debit, Credit, Description, Unit) that
     * imports into QuickBooks Online (Journal entries import) and Xero (Manual journals import).
     */
    @GetMapping("/export/{type}.csv")
    @Transactional
    public ResponseEntity<byte[]> export(@PathVariable String type, @RequestParam LocalDate from, @RequestParam LocalDate to) {
        CurrentUser.requireAdmin();
        Long cid = CurrentUser.communityId();
        Map<Long, String> unitLabels = units.findAllByCommunityId(cid).stream().collect(Collectors.toMap(Unit::getId, this::label));
        StringBuilder sb = new StringBuilder();
        Instant fromI = from.atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant toI = to.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant();
        switch (type) {
            case "invoices" -> {
                sb.append("Number,Unit,Category,Description,Amount,Paid,Balance,Due date,Status\n");
                invoices.findByCommunityIdAndDueDateBetween(cid, from, to).forEach(i -> sb.append(csv(i.getNumber(),
                        unitLabels.get(i.getUnitId()), i.getCategory(), i.getDescription(), dollars(i.getAmountCents()),
                        dollars(i.getPaidCents()), dollars(i.balanceCents()), i.getDueDate(), i.getStatus())));
            }
            case "payments" -> {
                sb.append("Date,Unit,Invoice ID,Amount,Method,Reference,Status\n");
                payments.findByCommunityIdAndPaidAtBetween(cid, fromI, toI).forEach(p -> sb.append(csv(
                        LocalDate.ofInstant(p.getPaidAt(), ZoneId.systemDefault()), unitLabels.get(p.getUnitId()),
                        p.getInvoiceId(), dollars(p.getAmountCents()), p.getMethod(), p.getReference(), p.getStatus())));
            }
            case "expenses" -> {
                sb.append("Date,Category,GL account,Vendor ID,Unit,Description,Amount,Method,Reference\n");
                expenses.findAllByCommunityId(cid).stream().filter(e -> !e.getDate().isBefore(from) && !e.getDate().isAfter(to))
                        .forEach(e -> sb.append(csv(e.getDate(), e.getCategory(), e.getGlAccount(), e.getVendorId(),
                                e.getUnitId() == null ? "Common" : unitLabels.get(e.getUnitId()), e.getDescription(),
                                dollars(e.getAmountCents()), e.getPaymentMethod(), e.getReference())));
            }
            case "journal" -> {
                sb.append("Date,JournalNo,Account,Debit,Credit,Description,Unit\n");
                Map<Long, Invoice> inv = invoices.findAllByCommunityId(cid).stream().collect(Collectors.toMap(Invoice::getId, Function.identity()));
                for (Payment p : payments.findByCommunityIdAndPaidAtBetween(cid, fromI, toI)) {
                    Invoice i = inv.get(p.getInvoiceId());
                    String cat = i == null ? "OTHER" : i.getCategory();
                    String jn = "P" + p.getId();
                    LocalDate d = LocalDate.ofInstant(p.getPaidAt(), ZoneId.systemDefault());
                    sb.append(csv(d, jn, "Operating Bank", dollars(p.getAmountCents()), "", "Payment " + p.getMethod(), unitLabels.get(p.getUnitId())));
                    sb.append(csv(d, jn, incomeAccount(cat), "", dollars(p.getAmountCents()), i == null ? "" : i.getDescription(), unitLabels.get(p.getUnitId())));
                }
                for (Expense e : expenses.findAllByCommunityId(cid)) {
                    if (e.getDate().isBefore(from) || e.getDate().isAfter(to)) continue;
                    String jn = "E" + e.getId();
                    String acct = e.getGlAccount() != null && !e.getGlAccount().isBlank() ? e.getGlAccount() : expenseAccount(e.getCategory());
                    sb.append(csv(e.getDate(), jn, acct, dollars(e.getAmountCents()), "", e.getDescription(), e.getUnitId() == null ? "Common" : unitLabels.get(e.getUnitId())));
                    sb.append(csv(e.getDate(), jn, "Operating Bank", "", dollars(e.getAmountCents()), e.getDescription(), ""));
                }
            }
            default -> throw ApiException.badRequest("Unknown export: " + type);
        }
        audit.record("EXPORT", "reports/" + type, from + ".." + to);
        String name = "communitynest-" + type + "-" + from + "-to-" + to + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + name + "\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    // ------------------------------------------------------------ helpers

    private Map<String, Long> incomeByCategory(Long cid, LocalDate from, LocalDate to, Set<Long> onlyUnits) {
        Instant fromI = from.atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant toI = to.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant();
        Map<Long, String> cat = invoices.findAllByCommunityId(cid).stream()
                .collect(Collectors.toMap(Invoice::getId, Invoice::getCategory));
        Map<String, Long> out = new TreeMap<>();
        for (Payment p : payments.findByCommunityIdAndPaidAtBetween(cid, fromI, toI)) {
            if (!"SUCCEEDED".equals(p.getStatus())) continue;
            if (onlyUnits != null && !onlyUnits.contains(p.getUnitId())) continue;
            out.merge(cat.getOrDefault(p.getInvoiceId(), "OTHER"), p.getAmountCents(), Long::sum);
        }
        return out;
    }

    private String label(Unit u) {
        return (u.getBuilding() == null || u.getBuilding().isBlank() ? "" : u.getBuilding() + " ") + u.getNumber();
    }

    private static String incomeAccount(String category) {
        return switch (category) {
            case "RENT" -> "Rental Income";
            case "DUES" -> "Assessment Income";
            case "LATE_FEE" -> "Late Fee Income";
            case "FINE" -> "Fines & Violations Income";
            case "AMENITY" -> "Amenity Income";
            case "PARKING" -> "Parking Income";
            case "SPECIAL_ASSESSMENT" -> "Special Assessment Income";
            case "SHORT_STAY" -> "Short-Stay Income";
            case "DEPOSIT" -> "Security Deposits Held";
            default -> "Other Income";
        };
    }

    private static String expenseAccount(String category) {
        return switch (category) {
            case "LANDSCAPING" -> "Landscaping";
            case "REPAIRS" -> "Repairs & Maintenance";
            case "UTILITIES" -> "Utilities";
            case "INSURANCE" -> "Insurance";
            case "MANAGEMENT" -> "Management Fees";
            case "SECURITY" -> "Security";
            case "CLEANING" -> "Janitorial";
            case "LEGAL" -> "Legal & Professional";
            case "TAXES" -> "Taxes";
            case "RESERVE" -> "Reserve Contributions";
            default -> "Other Expenses";
        };
    }

    private static String dollars(long cents) {
        return String.format("%.2f", cents / 100.0);
    }

    private static String csv(Object... values) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < values.length; i++) {
            if (i > 0) sb.append(',');
            String v = values[i] == null ? "" : values[i].toString();
            if (v.startsWith("=") || v.startsWith("+") || v.startsWith("-") && !v.matches("-?[0-9.]+") || v.startsWith("@")) {
                v = "'" + v; // prevent spreadsheet formula injection
            }
            if (v.contains(",") || v.contains("\"") || v.contains("\n")) v = "\"" + v.replace("\"", "\"\"") + "\"";
            sb.append(v);
        }
        return sb.append('\n').toString();
    }
}
