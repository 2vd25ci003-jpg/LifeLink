package com.communityblood.registry.model;

import java.util.List;

public enum BloodGroup {
    A_POSITIVE("A+"), A_NEGATIVE("A-"),
    B_POSITIVE("B+"), B_NEGATIVE("B-"),
    AB_POSITIVE("AB+"), AB_NEGATIVE("AB-"),
    O_POSITIVE("O+"), O_NEGATIVE("O-");

    private final String label;
    BloodGroup(String label) { this.label = label; }
    public String getLabel() { return label; }

    public static BloodGroup fromLabel(String value) {
        for (BloodGroup group : values()) {
            if (group.label.equalsIgnoreCase(value == null ? "" : value.trim())) return group;
        }
        throw new IllegalArgumentException("Invalid blood group");
    }

    /**
     * Returns compatible donor blood groups for a recipient of this blood group.
     */
    public List<BloodGroup> compatibleDonorGroups() {
        return switch (this) {
            case O_NEGATIVE -> List.of(O_NEGATIVE);
            case O_POSITIVE -> List.of(O_POSITIVE, O_NEGATIVE);
            case A_NEGATIVE -> List.of(A_NEGATIVE, O_NEGATIVE);
            case A_POSITIVE -> List.of(A_POSITIVE, A_NEGATIVE, O_POSITIVE, O_NEGATIVE);
            case B_NEGATIVE -> List.of(B_NEGATIVE, O_NEGATIVE);
            case B_POSITIVE -> List.of(B_POSITIVE, B_NEGATIVE, O_POSITIVE, O_NEGATIVE);
            case AB_NEGATIVE -> List.of(AB_NEGATIVE, A_NEGATIVE, B_NEGATIVE, O_NEGATIVE);
            case AB_POSITIVE -> List.of(values());
        };
    }
}
