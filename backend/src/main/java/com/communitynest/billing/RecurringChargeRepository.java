package com.communitynest.billing;

import com.communitynest.common.CommunityRepository;

import java.time.LocalDate;
import java.util.List;

public interface RecurringChargeRepository extends CommunityRepository<RecurringCharge> {
    List<RecurringCharge> findByActiveTrueAndNextRunDateLessThanEqual(LocalDate date);
}
