package com.communitynest.billing;

import com.communitynest.common.CommunityRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends CommunityRepository<Payment> {

    Optional<Payment> findByStripeSessionId(String sessionId);

    List<Payment> findByCommunityIdAndUnitIdOrderByIdDesc(Long communityId, Long unitId);

    List<Payment> findByCommunityIdAndPaidAtBetween(Long communityId, Instant from, Instant to);

    @Query("select coalesce(sum(p.amountCents), 0) from Payment p where p.communityId = :cid and p.status = 'SUCCEEDED' and p.paidAt >= :from")
    long collectedSince(Long cid, Instant from);
}
