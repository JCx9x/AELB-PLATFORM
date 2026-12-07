package es.aelb.backendweb.domain.category;

import java.time.LocalDate;
import java.util.Locale;
import java.util.Optional;

/**
 * Categorías oficiales WAF por edad. El turno forma parte de la categoría y
 * nunca se infiere a partir de sus límites de edad.
 *
 * Algunas categorías imponen además restricciones propias: las cadetes están
 * reservadas a un sexo concreto y la modalidad adaptada se disputa siempre a
 * peso libre.
 */
public enum CompetitionAgeCategory {
    PREBENJAMIN("Prebenjamín", null, 6, 7, Shift.MORNING),
    BENJAMIN("Benjamín", null, 8, 9, Shift.MORNING),
    ALEVIN("Alevín", null, 10, 11, Shift.MORNING),
    INFANTIL("Infantil", null, 12, 13, Shift.MORNING),
    CADETE_MASCULINO("Cadete", null, 14, 15, Shift.MORNING, Gender.MALE, false),
    CADETE_FEMENINO("Cadete", null, 14, 15, Shift.MORNING, Gender.FEMALE, false),
    SUB_JUNIOR("Sub Junior", "U15", 14, 15, Shift.MORNING),
    JUNIOR("Junior", "U18", 16, 18, Shift.MORNING),
    YOUTH("Youth", "U23", 19, 23, Shift.MORNING),
    AMATEUR("Amateur", null, null, null, Shift.MORNING),
    SENIOR("Senior", null, null, null, Shift.AFTERNOON),
    MASTER("Master", null, 40, null, Shift.MORNING),
    GRAND_MASTER("Grand Master", null, 50, null, Shift.MORNING),
    SENIOR_GRAND_MASTER("Senior Grand Master", null, 60, null, Shift.MORNING),
    SUPER_SENIOR_GRAND_MASTER("Super Senior Grand Master", null, 70, null, Shift.MORNING),
    ADAPTADA("Adaptada", null, null, null, Shift.MORNING, null, true);

    private final String displayName;
    private final String denomination;
    private final Integer minimumAge;
    private final Integer maximumAge;
    private final Shift shift;
    private final Gender requiredGender;
    private final boolean openWeight;

    CompetitionAgeCategory(String displayName, String denomination, Integer minimumAge, Integer maximumAge, Shift shift) {
        this(displayName, denomination, minimumAge, maximumAge, shift, null, false);
    }

    CompetitionAgeCategory(String displayName, String denomination, Integer minimumAge, Integer maximumAge, Shift shift,
                           Gender requiredGender, boolean openWeight) {
        this.displayName = displayName;
        this.denomination = denomination;
        this.minimumAge = minimumAge;
        this.maximumAge = maximumAge;
        this.shift = shift;
        this.requiredGender = requiredGender;
        this.openWeight = openWeight;
    }

    public String getDisplayName() { return displayName; }
    public String getDenomination() { return denomination; }
    public Integer getMinimumAge() { return minimumAge; }
    public Integer getMaximumAge() { return maximumAge; }
    public Shift getShift() { return shift; }
    /** Sexo obligatorio de la categoría, o {@code null} si admite cualquiera. */
    public Gender getRequiredGender() { return requiredGender; }
    /** Indica si la categoría se disputa siempre sin límite de peso. */
    public boolean isOpenWeight() { return openWeight; }

    public boolean acceptsGender(Gender gender) {
        return requiredGender == null || requiredGender == gender;
    }

    public boolean acceptsAge(int age) {
        return (minimumAge == null || age >= minimumAge)
                && (maximumAge == null || age <= maximumAge);
    }

    /** La edad WAF se calcula por año natural, no por el día del evento. */
    public boolean acceptsBirthDateForCompetitionYear(LocalDate birthDate, int competitionYear) {
        if (birthDate == null) return false;
        return acceptsAge(competitionYear - birthDate.getYear());
    }

    public static Optional<CompetitionAgeCategory> fromIdentifier(String value) {
        if (value == null || value.isBlank()) return Optional.empty();
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        return switch (normalized) {
            case "MASTERS" -> Optional.of(MASTER);
            case "GRAND_MASTERS" -> Optional.of(GRAND_MASTER);
            case "SENIOR_GRAND_MASTERS" -> Optional.of(SENIOR_GRAND_MASTER);
            default -> {
                try {
                    yield Optional.of(valueOf(normalized));
                } catch (IllegalArgumentException ex) {
                    yield Optional.empty();
                }
            }
        };
    }
}
