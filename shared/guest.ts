// Rounds a guest can save before they need an account.
export const guestRounds = 10;

// The terms guests can play: four illustrated terms from each topic, levels 1 to 5.
// Workbook IDs are permanent, so the list stays valid when the workbook is edited.
export const guestTermIds: ReadonlySet<number> = new Set([
  // Calculus: derivative, slope, limit, parabola
  1, 2, 21, 31,
  // Arithmetic: reciprocal, sum notation, greatest common divisor, fraction
  62, 76, 78, 81,
  // Trigonometry: cosine law, sine law, radians to degrees, pi
  86, 87, 88, 89,
  // Geometry: perpendicular, diameter, circumference, acute angle
  96, 112, 113, 117,
  // Algebra: discriminant, roots, system of equations, matrix
  136, 137, 140, 142,
  // Logical operators: therefore, contradiction, universal quantifier, if and only if
  151, 155, 159, 175,
  // Sets: subset, union, intersection, Venn diagram
  179, 183, 184, 187,
  // General math: nonnegative, prime numbers, constant, consecutive
  196, 197, 198, 201,
  // Statistics and probability: median, sample, distribution, variance
  204, 210, 216, 224,
  // Computer science: algorithm, binary number, syntax, bug
  232, 235, 252, 254,
]);
