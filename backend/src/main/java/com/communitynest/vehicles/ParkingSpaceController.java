package com.communitynest.vehicles;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/parking-spaces")
public class ParkingSpaceController extends CommunityCrudController<ParkingSpace> {


    public ParkingSpaceController(ParkingSpaceRepository repo) {
        super(repo, "ParkingSpace");
    }

    @Override
    protected boolean adminOnlyWrite() {
        return true;
    }
}
