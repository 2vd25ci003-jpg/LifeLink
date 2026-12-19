package com.communityblood.registry.controller;

import com.communityblood.registry.dto.BloodBankResponse;
import com.communityblood.registry.dto.DonorResponse;
import com.communityblood.registry.model.BloodBank;
import com.communityblood.registry.model.Donor;
import com.communityblood.registry.model.FacilityType;
import com.communityblood.registry.repository.BloodBankRepository;
import com.communityblood.registry.repository.DonorRepository;
import com.communityblood.registry.service.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin
public class AuthController {

    private final DonorRepository donorRepository;
    private final BloodBankRepository bloodBankRepository;
    private final AuthService authService;

    public AuthController(
        DonorRepository donorRepository,
        BloodBankRepository bloodBankRepository,
        AuthService authService
    ) {
        this.donorRepository = donorRepository;
        this.bloodBankRepository = bloodBankRepository;
        this.authService = authService;
    }

    public record LoginInput(
        @NotBlank String identifier,
        @NotBlank String password
    ) {}

    public record ForgotPasswordInput(
        @NotBlank String identifier,
        @NotBlank String verification,
        @NotBlank @Size(min = 4, max = 64) String newPassword
    ) {}

    public record HospitalRegisterInput(
        @NotBlank @Size(max = 150) String name,
        @NotBlank String facilityType,
        @NotBlank @Size(max = 250) String address,
        @NotBlank @Size(max = 100) String city,
        @NotBlank @Pattern(regexp = "^[0-9+() -]{7,20}$") String phone,
        @NotBlank @Email @Size(max = 100) String email,
        @NotBlank @Size(min = 4, max = 64) String password,
        @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
        @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
        Boolean available24x7
    ) {}

    @PostMapping("/donor/login")
    public Map<String, Object> donorLogin(@Valid @RequestBody LoginInput input) {
        String id = input.identifier().trim();
        Donor donor = donorRepository.findFirstByMobile(id)
            .or(() -> donorRepository.findFirstByEmailIgnoreCase(id))
            .orElseThrow(() -> new IllegalArgumentException("Invalid donor mobile/email or password"));

        if (!authService.verifyPassword(input.password(), donor.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid donor mobile/email or password");
        }

        String token = authService.issueToken("DONOR", donor.getDonorId());
        return Map.of(
            "token", token,
            "role", "DONOR",
            "donor", DonorResponse.from(donor)
        );
    }

    @PostMapping("/hospital/register")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> hospitalRegister(@Valid @RequestBody HospitalRegisterInput input) {
        if (bloodBankRepository.findFirstByEmailIgnoreCase(input.email().trim()).isPresent()) {
            throw new IllegalArgumentException("An account with this hospital email already exists");
        }

        FacilityType type;
        try {
            type = FacilityType.valueOf(input.facilityType().trim().toUpperCase());
        } catch (Exception ex) {
            throw new IllegalArgumentException("Facility type must be BLOOD_BANK or HOSPITAL");
        }

        BloodBank bank = new BloodBank();
        bank.setName(input.name().trim());
        bank.setFacilityType(type);
        bank.setAddress(input.address().trim());
        bank.setCity(input.city().trim());
        bank.setPhone(input.phone().trim());
        bank.setEmail(input.email().trim().toLowerCase());
        bank.setPasswordHash(authService.hashPassword(input.password()));
        bank.setLatitude(input.latitude());
        bank.setLongitude(input.longitude());
        bank.setAvailable24x7(input.available24x7() == null || input.available24x7());

        BloodBank saved = bloodBankRepository.save(bank);
        String token = authService.issueToken("HOSPITAL", saved.getBankId());
        return Map.of(
            "token", token,
            "role", "HOSPITAL",
            "hospital", BloodBankResponse.from(saved, null)
        );
    }

    @PostMapping("/hospital/login")
    public Map<String, Object> hospitalLogin(@Valid @RequestBody LoginInput input) {
        String id = input.identifier().trim();
        BloodBank bank = bloodBankRepository.findFirstByEmailIgnoreCase(id)
            .or(() -> bloodBankRepository.findFirstByPhone(id))
            .orElseThrow(() -> new IllegalArgumentException("Invalid hospital email/phone or password"));

        if (!authService.verifyPassword(input.password(), bank.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid hospital email/phone or password");
        }

        String token = authService.issueToken("HOSPITAL", bank.getBankId());
        return Map.of(
            "token", token,
            "role", "HOSPITAL",
            "hospital", BloodBankResponse.from(bank, null)
        );
    }

    @PostMapping("/donor/forgot-password")
    public Map<String, String> donorForgotPassword(@Valid @RequestBody ForgotPasswordInput input) {
        String id = input.identifier().trim();
        Donor donor = donorRepository.findFirstByMobile(id)
            .or(() -> donorRepository.findFirstByEmailIgnoreCase(id))
            .orElseThrow(() -> new IllegalArgumentException("Donor account not found for this mobile or email"));

        if (!donor.getVillage().trim().equalsIgnoreCase(input.verification().trim())) {
            throw new IllegalArgumentException("Verification failed: village does not match our records");
        }

        donor.setPasswordHash(authService.hashPassword(input.newPassword()));
        donorRepository.save(donor);
        return Map.of("message", "Password reset successful. You can now log in with your new password.");
    }

    @PostMapping("/hospital/forgot-password")
    public Map<String, String> hospitalForgotPassword(@Valid @RequestBody ForgotPasswordInput input) {
        String id = input.identifier().trim();
        BloodBank bank = bloodBankRepository.findFirstByEmailIgnoreCase(id)
            .or(() -> bloodBankRepository.findFirstByPhone(id))
            .orElseThrow(() -> new IllegalArgumentException("Hospital account not found for this email or phone"));

        String ver = input.verification().trim();
        boolean matchesCity = bank.getCity().trim().equalsIgnoreCase(ver);
        boolean matchesPhone = bank.getPhone().trim().equalsIgnoreCase(ver);
        if (!matchesCity && !matchesPhone) {
            throw new IllegalArgumentException("Verification failed: city or phone does not match our records");
        }

        bank.setPasswordHash(authService.hashPassword(input.newPassword()));
        bloodBankRepository.save(bank);
        return Map.of("message", "Hospital password reset successful. You can now log in.");
    }
}
