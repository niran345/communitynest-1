package com.communitynest.billing;

import com.communitynest.common.CommunityRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;

public interface InvoiceRepository extends CommunityRepository<Invoice> {

    Page<Invoice> findByCommunityIdAndUnitId(Long communityId, Long unitId, Pageable pageable);

    Page<Invoice> findByCommunityIdAndStatusIn(Long communityId, List<String> statuses, Pageable pageable);

    List<Invoice> findByStatusInAndDueDateBefore(List<String> statuses, LocalDate date);

    List<Invoice> findByCommunityIdAndDueDateBetween(Long communityId, LocalDate from, LocalDate to);

    boolean existsBySourceTypeAndSourceIdAndDueDate(String sourceType, Long sourceId, LocalDate dueDate);

    long countByCommunityId(Long communityId);

    @Query("select coalesce(sum(i.amountCents - i.paidCents), 0) from Invoice i where i.communityId = :cid and i.status in ('OPEN','PARTIAL','OVERDUE')")
    long outstanding(Long cid);

    @Query("select coalesce(sum(i.amountCents - i.paidCents), 0) from Invoice i where i.communityId = :cid and i.unitId = :unitId and i.status in ('OPEN','PARTIAL','OVERDUE')")
    long unitBalance(Long cid, Long unitId);

    @Query("select coalesce(sum(i.amountCents - i.paidCents), 0) from Invoice i where i.communityId = :cid and i.status = 'OVERDUE'")
    long overdue(Long cid);
}
