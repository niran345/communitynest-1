package com.communitynest.accounting;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/budgets")
public class BudgetController extends CommunityCrudController<Budget> {


    public BudgetController(BudgetRepository repo) {
        super(repo, "Budget");
    }

    @Override
    protected boolean adminOnlyWrite() {
        return true;
    }
}
