package com.communitynest.billing;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/recurring-charges")
public class RecurringChargeController extends CommunityCrudController<RecurringCharge> {


    public RecurringChargeController(RecurringChargeRepository repo) {
        super(repo, "RecurringCharge");
    }

    @Override
    protected boolean residentsSeeOnlyOwn() {
        return true;
    }

    @Override
    protected String residentFilterField() {
        return "unitId";
    }

    @Override
    protected boolean adminOnlyWrite() {
        return true;
    }
}
