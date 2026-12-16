export const lessons = {
  fundamentals: {
    goal: "Double the first value.",
    starter: "answer = values[0]\nprint(answer)",
    hint: "Multiply by 2.",
    tests: [
      [[3], 6],
      [[7], 14],
    ],
  },
  algorithms: {
    goal: "Find the range of a list.",
    starter: "answer = max(values)",
    hint: "Subtract the minimum.",
    tests: [
      [[4, 8, 2], 6],
      [[1, 5], 4],
    ],
  },
  statistics: {
    goal: "Calculate the arithmetic mean of values.",
    starter: "total = sum(values)\nanswer = total\nprint(answer)",
    hint: "Divide the total by len(values).",
    tests: [
      [[3, 6, 9], 6],
      [[1, 4, 5, 10], 5],
    ],
  },
  mathematics: {
    goal: "Find the hypotenuse from two side lengths.",
    starter: "a = values[0]\nb = values[1]\nanswer = a + b",
    hint: "Take the square root of the sum of the squares.",
    tests: [
      [[3, 4], 5],
      [[5, 12], 13],
    ],
  },
  physics: {
    goal: "Compute distance in meters from speed (m/s) and time (s).",
    starter: "answer = values[0]",
    hint: "Speed is constant. Multiply speed by time.",
    tests: [
      [[4, 3], 12],
      [[2, 6], 12],
    ],
  },
  scientific: {
    goal: "Compute one trapezoid area from two heights and width.",
    starter: "answer = values[2]",
    hint: "Multiply the mean height by the width.",
    tests: [
      [[2, 6, 3], 12],
      [[3, 7, 4], 20],
    ],
  },
};
