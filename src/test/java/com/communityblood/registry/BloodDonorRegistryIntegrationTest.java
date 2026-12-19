package com.communityblood.registry;

import com.communityblood.registry.model.BloodGroup;
import com.communityblood.registry.model.Donor;
import com.communityblood.registry.model.EmergencyRequest;
import com.communityblood.registry.model.RequestStatus;
import com.communityblood.registry.repository.DonorRepository;
import com.communityblood.registry.repository.EmergencyRequestRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class BloodDonorRegistryIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private DonorRepository donorRepository;

    @Autowired
    private EmergencyRequestRepository requestRepository;

    @BeforeEach
    void cleanDb() {
        requestRepository.deleteAll();
        donorRepository.deleteAll();
    }

    @Test
    void frontendStaticAssetsAreServed() throws Exception {
        mockMvc.perform(get("/"))
            .andExpect(status().isOk())
            .andExpect(forwardedUrl("index.html"));

        mockMvc.perform(get("/index.html"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("Community Blood Donor Registry")));

        mockMvc.perform(get("/app.js"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("donors/nearby")));

        mockMvc.perform(get("/styles.css"))
            .andExpect(status().isOk());
    }

    @Test
    void donorCrudSearchAndLocationPrivacyAreEnforced() throws Exception {
        // 1. Register donor WITHOUT location sharing consent, even if coordinates are sent
        String noSharePayload = """
            {
              "fullName": "Asha Rao",
              "mobile": "9876543210",
              "bloodGroup": "O+",
              "village": "Greenfield",
              "email": "asha@example.com",
              "consentToContact": true,
              "shareLocation": false,
              "latitude": 12.9716,
              "longitude": 77.5946
            }
            """;

        MvcResult createResult = mockMvc.perform(post("/api/donors")
                .contentType(MediaType.APPLICATION_JSON)
                .content(noSharePayload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.fullName").value("Asha Rao"))
            .andExpect(jsonPath("$.shareLocation").value(false))
            .andExpect(jsonPath("$.latitude").doesNotExist())
            .andExpect(jsonPath("$.longitude").doesNotExist())
            .andReturn();

        Long donorId = objectMapper.readTree(createResult.getResponse().getContentAsString())
            .get("donorId").asLong();

        // Verify DB did NOT store coordinates when shareLocation = false
        Donor saved = donorRepository.findById(donorId).orElseThrow();
        assertThat(saved.isShareLocation()).isFalse();
        assertThat(saved.getLatitude()).isNull();
        assertThat(saved.getLongitude()).isNull();

        // 2. Search by blood group and by village
        mockMvc.perform(get("/api/donors").param("bloodGroup", "O+"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/donors").param("village", "green"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].latitude").doesNotExist());

        // 3. Retrieve donor via GET /{id}
        mockMvc.perform(get("/api/donors/{id}", donorId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.donorId").value(donorId))
            .andExpect(jsonPath("$.latitude").doesNotExist())
            .andExpect(jsonPath("$.longitude").doesNotExist());

        // 4. Update donor WITH location sharing consent
        String updatePayload = """
            {
              "fullName": "Asha Rao Updated",
              "mobile": "9876543210",
              "bloodGroup": "O+",
              "village": "Greenfield",
              "email": "asha@example.com",
              "consentToContact": true,
              "shareLocation": true,
              "latitude": 12.9716,
              "longitude": 77.5946
            }
            """;

        mockMvc.perform(put("/api/donors/{id}", donorId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(updatePayload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.fullName").value("Asha Rao Updated"))
            .andExpect(jsonPath("$.shareLocation").value(true))
            .andExpect(jsonPath("$.latitude").doesNotExist())
            .andExpect(jsonPath("$.longitude").doesNotExist());

        Donor updated = donorRepository.findById(donorId).orElseThrow();
        assertThat(updated.getLatitude()).isEqualTo(12.9716);
        assertThat(updated.getLongitude()).isEqualTo(77.5946);

        // 5. Delete donor
        mockMvc.perform(delete("/api/donors/{id}", donorId))
            .andExpect(status().isNoContent());

        assertThat(donorRepository.findById(donorId)).isEmpty();
    }

    @Test
    void nearbySearchWorksAcross5Km10Km25Km50KmRadiiWithoutExposingGps() throws Exception {
        // Origin: 12.9716, 77.5946
        // ~2.2 km away
        saveLocationDonor("Donor 2km", "9111111111", BloodGroup.O_POSITIVE, 12.9850, 77.6100);
        // ~8.2 km away
        saveLocationDonor("Donor 8km", "9222222222", BloodGroup.O_POSITIVE, 13.0450, 77.5946);
        // ~18.7 km away
        saveLocationDonor("Donor 19km", "9333333333", BloodGroup.O_POSITIVE, 13.1400, 77.5946);
        // ~40.0 km away
        saveLocationDonor("Donor 40km", "9444444444", BloodGroup.O_POSITIVE, 13.3310, 77.5946);
        // ~80.0 km away (outside 50 km)
        saveLocationDonor("Donor 80km", "9555555555", BloodGroup.O_POSITIVE, 13.6910, 77.5946);

        // 5 km -> 1 donor
        mockMvc.perform(get("/api/donors/nearby")
                .param("latitude", "12.9716")
                .param("longitude", "77.5946")
                .param("radiusKm", "5")
                .param("bloodGroup", "O+"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].fullName").value("Donor 2km"))
            .andExpect(jsonPath("$[0].latitude").doesNotExist())
            .andExpect(jsonPath("$[0].longitude").doesNotExist());

        // 10 km -> 2 donors
        mockMvc.perform(get("/api/donors/nearby")
                .param("latitude", "12.9716")
                .param("longitude", "77.5946")
                .param("radiusKm", "10"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2));

        // 25 km -> 3 donors
        mockMvc.perform(get("/api/donors/nearby")
                .param("latitude", "12.9716")
                .param("longitude", "77.5946")
                .param("radiusKm", "25"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(3));

        // 50 km -> 4 donors sorted by distance
        MvcResult res50 = mockMvc.perform(get("/api/donors/nearby")
                .param("latitude", "12.9716")
                .param("longitude", "77.5946")
                .param("radiusKm", "50"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(4))
            .andReturn();

        JsonNode arr = objectMapper.readTree(res50.getResponse().getContentAsString());
        assertThat(arr.get(0).get("distanceKm").asDouble()).isLessThan(arr.get(1).get("distanceKm").asDouble());
        assertThat(arr.get(1).get("distanceKm").asDouble()).isLessThan(arr.get(2).get("distanceKm").asDouble());
        assertThat(arr.get(2).get("distanceKm").asDouble()).isLessThan(arr.get(3).get("distanceKm").asDouble());
    }

    @Test
    void invalidAndEmptyInputsReturnBadRequest() throws Exception {
        // Empty donor payload
        mockMvc.perform(post("/api/donors")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").exists());

        // shareLocation = true without coordinates
        String missingCoords = """
            {
              "fullName": "Test Donor",
              "mobile": "9876543210",
              "bloodGroup": "A+",
              "village": "Town",
              "consentToContact": true,
              "shareLocation": true
            }
            """;
        mockMvc.perform(post("/api/donors")
                .contentType(MediaType.APPLICATION_JSON)
                .content(missingCoords))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").value("Latitude and longitude are required when shareLocation is enabled"));

        // Out-of-range latitude in nearby search
        mockMvc.perform(get("/api/donors/nearby")
                .param("latitude", "120.0")
                .param("longitude", "77.5")
                .param("radiusKm", "10"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").exists());

        // Invalid emergency request (blank fields)
        mockMvc.perform(post("/api/requests")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").exists());

        // Non-existent request ID
        mockMvc.perform(get("/api/requests/99999"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").value("Request not found: 99999"));
    }

    @Test
    void emergencyRequestCrudAndDonorRelationshipWork() throws Exception {
        Donor donor = saveLocationDonor("Matched Donor", "9333333333", BloodGroup.A_POSITIVE, 12.9716, 77.5946);

        String requestPayload = """
            {
              "requesterName": "Ravi Kumar",
              "contactNumber": "9444444444",
              "bloodGroup": "A+",
              "hospitalName": "City General Hospital",
              "location": "Northside",
              "urgency": "URGENT",
              "details": "Need 2 units"
            }
            """;

        MvcResult createResult = mockMvc.perform(post("/api/requests")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestPayload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.requestId").isNumber())
            .andExpect(jsonPath("$.requesterName").value("Ravi Kumar"))
            .andExpect(jsonPath("$.requestStatus").value("PENDING"))
            .andReturn();

        Long requestId = objectMapper.readTree(createResult.getResponse().getContentAsString())
            .get("requestId").asLong();

        // Assign donor FK
        mockMvc.perform(patch("/api/requests/{id}/assign-donor", requestId)
                .param("donorId", donor.getDonorId().toString()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.matchedDonorId").value(donor.getDonorId()));

        // Update status
        mockMvc.perform(patch("/api/requests/{id}/status", requestId)
                .param("status", "CONTACTED"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.requestStatus").value("CONTACTED"));

        EmergencyRequest savedReq = requestRepository.findById(requestId).orElseThrow();
        assertThat(savedReq.getRequestStatus()).isEqualTo(RequestStatus.CONTACTED);

        // Update full request
        String updateReqPayload = """
            {
              "requesterName": "Ravi Kumar",
              "contactNumber": "9444444444",
              "bloodGroup": "A+",
              "hospitalName": "City General Hospital",
              "location": "Northside Ward 2",
              "urgency": "CRITICAL",
              "details": "Urgent update"
            }
            """;
        mockMvc.perform(put("/api/requests/{id}", requestId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(updateReqPayload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.location").value("Northside Ward 2"))
            .andExpect(jsonPath("$.urgency").value("CRITICAL"));

        // Delete request
        mockMvc.perform(delete("/api/requests/{id}", requestId))
            .andExpect(status().isNoContent());

        assertThat(requestRepository.findById(requestId)).isEmpty();
    }

    @Test
    void compatibilitySearchAvailabilityAndStatsWork() throws Exception {
        Donor oNeg = saveLocationDonor("Universal Donor", "9666666666", BloodGroup.O_NEGATIVE, 12.9716, 77.5946);
        saveLocationDonor("A Pos Donor", "9777777777", BloodGroup.A_POSITIVE, 12.9800, 77.6000);

        // Exact A+ search -> 1 donor
        mockMvc.perform(get("/api/donors").param("bloodGroup", "A+"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));

        // Compatible A+ search -> 2 donors (A+ and O-)
        mockMvc.perform(get("/api/donors")
                .param("bloodGroup", "A+")
                .param("includeCompatible", "true"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2));

        // Pause O- donor -> excluded from active search
        mockMvc.perform(patch("/api/donors/{id}/availability", oNeg.getDonorId())
                .param("active", "false"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(get("/api/stats"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.activeDonors").value(1))
            .andExpect(jsonPath("$.gpsDonors").value(1));
    }

    @Test
    void bloodBanksAndHospitalsCrudAndNearbySearchWork() throws Exception {
        String bankPayload = """
            {
              "name": "Victoria Hospital Blood Bank",
              "facilityType": "BLOOD_BANK",
              "address": "Fort Road, KR Market",
              "city": "Bengaluru",
              "phone": "08026701150",
              "latitude": 12.9634,
              "longitude": 77.5740,
              "available24x7": true
            }
            """;

        MvcResult created = mockMvc.perform(post("/api/blood-banks")
                .contentType(MediaType.APPLICATION_JSON)
                .content(bankPayload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.name").value("Victoria Hospital Blood Bank"))
            .andExpect(jsonPath("$.facilityType").value("BLOOD_BANK"))
            .andReturn();

        Long bankId = objectMapper.readTree(created.getResponse().getContentAsString())
            .get("bankId").asLong();

        mockMvc.perform(get("/api/blood-banks").param("city", "bengaluru"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/blood-banks/nearby")
                .param("latitude", "12.9716")
                .param("longitude", "77.5946")
                .param("radiusKm", "10")
                .param("type", "BLOOD_BANK"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].distanceKm").isNumber());

        mockMvc.perform(delete("/api/blood-banks/{id}", bankId))
            .andExpect(status().isNoContent());
    }

    @Test
    void donorAndHospitalAuthenticationWork() throws Exception {
        String donorPayload = """
            {
              "fullName": "Auth Donor",
              "mobile": "9888877777",
              "bloodGroup": "B+",
              "village": "Hubli",
              "email": "authdonor@example.com",
              "consentToContact": true,
              "password": "secret123"
            }
            """;
        mockMvc.perform(post("/api/donors")
                .contentType(MediaType.APPLICATION_JSON)
                .content(donorPayload))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/auth/donor/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"9888877777\",\"password\":\"secret123\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("DONOR"))
            .andExpect(jsonPath("$.token").exists());

        mockMvc.perform(post("/api/auth/donor/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"9888877777\",\"password\":\"wrongpass\"}"))
            .andExpect(status().isBadRequest());

        String hospPayload = """
            {
              "name": "KIMS Hospital",
              "facilityType": "HOSPITAL",
              "address": "Vidyanagar",
              "city": "Hubli",
              "phone": "08362370000",
              "email": "kims@example.com",
              "password": "hosp123",
              "latitude": 15.3647,
              "longitude": 75.1240,
              "available24x7": true
            }
            """;
        mockMvc.perform(post("/api/auth/hospital/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(hospPayload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.role").value("HOSPITAL"));

        mockMvc.perform(post("/api/auth/hospital/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"kims@example.com\",\"password\":\"hosp123\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("HOSPITAL"));
    }

    @Test
    void donationHistoryAndCertificateCodeWork() throws Exception {
        String donationPayload = """
            {
              "donorName": "Kiran Shetty",
              "bloodGroup": "O+",
              "unitsMl": 450,
              "hospitalName": "KIMS Hospital",
              "city": "Hubli"
            }
            """;

        MvcResult created = mockMvc.perform(post("/api/donations")
                .contentType(MediaType.APPLICATION_JSON)
                .content(donationPayload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.donorName").value("Kiran Shetty"))
            .andExpect(jsonPath("$.unitsMl").value(450))
            .andExpect(jsonPath("$.certificateCode").exists())
            .andReturn();

        Long donationId = objectMapper.readTree(created.getResponse().getContentAsString())
            .get("donationId").asLong();

        mockMvc.perform(get("/api/donations"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(delete("/api/donations/{id}", donationId))
            .andExpect(status().isNoContent());
    }

    @Test
    void forgotPasswordAndDonorDeleteWithHistoryWork() throws Exception {
        String donorPayload = """
            {
              "fullName": "Reset Donor",
              "mobile": "9777766666",
              "bloodGroup": "O+",
              "village": "Dharwad",
              "consentToContact": true,
              "password": "oldpass"
            }
            """;
        MvcResult createdDonor = mockMvc.perform(post("/api/donors")
                .contentType(MediaType.APPLICATION_JSON)
                .content(donorPayload))
            .andExpect(status().isCreated())
            .andReturn();
        Long donorId = objectMapper.readTree(createdDonor.getResponse().getContentAsString())
            .get("donorId").asLong();

        // Donor forgot password
        mockMvc.perform(post("/api/auth/donor/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"9777766666\",\"verification\":\"Dharwad\",\"newPassword\":\"newpass123\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/donor/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"9777766666\",\"password\":\"newpass123\"}"))
            .andExpect(status().isOk());

        // Link a donation history row then delete donor (must unlink cleanly)
        String donationPayload = """
            {
              "donorId": %d,
              "donorName": "Reset Donor",
              "bloodGroup": "O+",
              "unitsMl": 350,
              "hospitalName": "SDM Hospital",
              "city": "Dharwad"
            }
            """.formatted(donorId);
        mockMvc.perform(post("/api/donations")
                .contentType(MediaType.APPLICATION_JSON)
                .content(donationPayload))
            .andExpect(status().isCreated());

        mockMvc.perform(delete("/api/donors/{id}", donorId))
            .andExpect(status().isNoContent());

        // Hospital forgot password
        String hospPayload = """
            {
              "name": "SDM Blood Bank",
              "facilityType": "BLOOD_BANK",
              "address": "Sattur",
              "city": "Dharwad",
              "phone": "08362477777",
              "email": "sdm@hosp.com",
              "password": "oldh",
              "latitude": 15.42,
              "longitude": 75.04
            }
            """;
        mockMvc.perform(post("/api/auth/hospital/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(hospPayload))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/auth/hospital/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"sdm@hosp.com\",\"verification\":\"Dharwad\",\"newPassword\":\"newhosp123\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/hospital/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"sdm@hosp.com\",\"password\":\"newhosp123\"}"))
            .andExpect(status().isOk());
    }

    private Donor saveLocationDonor(String name, String mobile, BloodGroup bg, double lat, double lon) {
        Donor donor = new Donor();
        donor.setFullName(name);
        donor.setMobile(mobile);
        donor.setBloodGroup(bg);
        donor.setVillage("TestVillage");
        donor.setConsentToContact(true);
        donor.setShareLocation(true);
        donor.setLatitude(lat);
        donor.setLongitude(lon);
        return donorRepository.save(donor);
    }
}
