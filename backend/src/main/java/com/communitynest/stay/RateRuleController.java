package com.communitynest.stay;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/rate-rules")
public class RateRuleController extends CommunityCrudController<RateRule> {


    public RateRuleController(RateRuleRepository repo) {
        super(repo, "RateRule");
    }

    @Override
    protected boolean adminOnlyWrite() {
        return true;
    }

    @Override
    protected boolean staffOnlyRead() {
        return true;
    }
}
