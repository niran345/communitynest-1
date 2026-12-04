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
@RequestMapping("/api/housekeeping")
public class HousekeepingTaskController extends CommunityCrudController<HousekeepingTask> {


    public HousekeepingTaskController(HousekeepingTaskRepository repo) {
        super(repo, "HousekeepingTask");
    }

    @Override
    protected boolean staffOnlyRead() {
        return true;
    }
}
