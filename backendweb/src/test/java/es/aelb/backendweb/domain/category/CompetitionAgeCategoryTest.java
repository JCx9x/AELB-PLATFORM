package es.aelb.backendweb.domain.category;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CompetitionAgeCategoryTest {

    @Test
    void definesOfficialCategoriesAndTheirShifts() {
        assertEquals(16, CompetitionAgeCategory.values().length);
        assertEquals(List.of(
                        "PREBENJAMIN", "BENJAMIN", "ALEVIN", "INFANTIL", "CADETE_MASCULINO", "CADETE_FEMENINO",
                        "SUB_JUNIOR", "JUNIOR", "YOUTH", "AMATEUR", "SENIOR", "MASTER", "GRAND_MASTER",
                        "SENIOR_GRAND_MASTER", "SUPER_SENIOR_GRAND_MASTER", "ADAPTADA"
                ),
                Arrays.stream(CompetitionAgeCategory.values()).map(Enum::name).toList());
        assertEquals(Shift.AFTERNOON, CompetitionAgeCategory.SENIOR.getShift());
        assertEquals(15, Arrays.stream(CompetitionAgeCategory.values())
                .filter(category -> category.getShift() == Shift.MORNING)
                .count());
    }

    @Test
    void acceptsAllInclusiveLimitedRanges() {
        assertRange(CompetitionAgeCategory.PREBENJAMIN, 6, 7);
        assertRange(CompetitionAgeCategory.BENJAMIN, 8, 9);
        assertRange(CompetitionAgeCategory.ALEVIN, 10, 11);
        assertRange(CompetitionAgeCategory.INFANTIL, 12, 13);
        assertRange(CompetitionAgeCategory.CADETE_MASCULINO, 14, 15);
        assertRange(CompetitionAgeCategory.CADETE_FEMENINO, 14, 15);
        assertRange(CompetitionAgeCategory.SUB_JUNIOR, 14, 15);
        assertRange(CompetitionAgeCategory.JUNIOR, 16, 18);
        assertRange(CompetitionAgeCategory.YOUTH, 19, 23);
    }

    @Test
    void acceptsUnlimitedSeniorAndMastersMinimums() {
        assertNull(CompetitionAgeCategory.SENIOR.getMinimumAge());
        assertNull(CompetitionAgeCategory.SENIOR.getMaximumAge());
        assertTrue(CompetitionAgeCategory.SENIOR.acceptsAge(0));
        assertTrue(CompetitionAgeCategory.SENIOR.acceptsAge(120));
        assertNull(CompetitionAgeCategory.AMATEUR.getMinimumAge());
        assertNull(CompetitionAgeCategory.AMATEUR.getMaximumAge());
        assertTrue(CompetitionAgeCategory.AMATEUR.acceptsAge(0));
        assertTrue(CompetitionAgeCategory.AMATEUR.acceptsAge(120));
        assertEquals(Shift.MORNING, CompetitionAgeCategory.AMATEUR.getShift());

        assertMinimumOnly(CompetitionAgeCategory.MASTER, 40);
        assertMinimumOnly(CompetitionAgeCategory.GRAND_MASTER, 50);
        assertMinimumOnly(CompetitionAgeCategory.SENIOR_GRAND_MASTER, 60);
        assertMinimumOnly(CompetitionAgeCategory.SUPER_SENIOR_GRAND_MASTER, 70);
    }

    @Test
    void cadetCategoriesAreRestrictedBySex() {
        assertEquals(Gender.MALE, CompetitionAgeCategory.CADETE_MASCULINO.getRequiredGender());
        assertEquals(Gender.FEMALE, CompetitionAgeCategory.CADETE_FEMENINO.getRequiredGender());
        assertTrue(CompetitionAgeCategory.CADETE_MASCULINO.acceptsGender(Gender.MALE));
        assertFalse(CompetitionAgeCategory.CADETE_MASCULINO.acceptsGender(Gender.FEMALE));
        assertFalse(CompetitionAgeCategory.CADETE_FEMENINO.acceptsGender(Gender.OPEN));
        assertTrue(CompetitionAgeCategory.SENIOR.acceptsGender(Gender.OPEN));
    }

    @Test
    void adaptedCategoryHasNoAgeLimitAndOpenWeight() {
        assertNull(CompetitionAgeCategory.ADAPTADA.getMinimumAge());
        assertNull(CompetitionAgeCategory.ADAPTADA.getMaximumAge());
        assertTrue(CompetitionAgeCategory.ADAPTADA.acceptsAge(0));
        assertTrue(CompetitionAgeCategory.ADAPTADA.acceptsAge(120));
        assertTrue(CompetitionAgeCategory.ADAPTADA.isOpenWeight());
        assertNull(CompetitionAgeCategory.ADAPTADA.getRequiredGender());
        assertFalse(CompetitionAgeCategory.SENIOR.isOpenWeight());
    }

    @Test
    void calculatesAgeByCompetitionCalendarYear() {
        LocalDate bornOnNewYearsEve = LocalDate.of(2010, 12, 31);
        assertTrue(CompetitionAgeCategory.SUB_JUNIOR.acceptsBirthDateForCompetitionYear(bornOnNewYearsEve, 2024));
        assertFalse(CompetitionAgeCategory.JUNIOR.acceptsBirthDateForCompetitionYear(bornOnNewYearsEve, 2024));
    }

    private static void assertRange(CompetitionAgeCategory category, int minimum, int maximum) {
        assertTrue(category.acceptsAge(minimum));
        assertTrue(category.acceptsAge(maximum));
        assertFalse(category.acceptsAge(minimum - 1));
        assertFalse(category.acceptsAge(maximum + 1));
    }

    private static void assertMinimumOnly(CompetitionAgeCategory category, int minimum) {
        assertEquals(minimum, category.getMinimumAge());
        assertNull(category.getMaximumAge());
        assertFalse(category.acceptsAge(minimum - 1));
        assertTrue(category.acceptsAge(minimum));
        assertTrue(category.acceptsAge(120));
    }
}
