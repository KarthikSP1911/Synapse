import type { Skill } from "@/features/skills/lib/types";

/**
 * Mental-maths shortcuts for the Tips & Tricks page, grouped by topic. Every example's answer is checked by a test, so a typo in
 * a worked example cannot slip through.
 */

export interface Example {
  /** The sum as written, using ×, ÷, +, − and "a% of b". */
  question: string;
  answer: number;
  /** The working, step by step. */
  steps: string[];
}

export interface Tip {
  id: string;
  title: string;
  /** The rule in one or two sentences. */
  rule: string;
  example: Example;
}

export interface TipGroup {
  id: string;
  title: string;
  /** The skill to practise these on. */
  skill: Skill;
  tips: Tip[];
}

export const TIP_GROUPS: readonly TipGroup[] = [
  {
    id: "multiplication",
    title: "Multiplication",
    skill: "multiplication",
    tips: [
      {
        id: "times-11",
        title: "Times 11",
        rule: "For a two-digit number, write its digits apart and put their sum in the middle. If the sum is 10 or more, carry the 1 into the first digit.",
        example: { question: "72 × 11", answer: 792, steps: ["7 _ 2", "7 + 2 = 9 goes in the middle", "792"] },
      },
      {
        id: "times-5",
        title: "Times 5",
        rule: "Multiplying by 5 is multiplying by 10 and halving. Halve first when the number is even.",
        example: { question: "48 × 5", answer: 240, steps: ["Half of 48 is 24", "24 × 10 = 240"] },
      },
      {
        id: "times-9",
        title: "Times 9",
        rule: "Multiply by 10, then take the number away once.",
        example: { question: "37 × 9", answer: 333, steps: ["37 × 10 = 370", "370 − 37 = 333"] },
      },
      {
        id: "times-25",
        title: "Times 25",
        rule: "25 is a quarter of 100: divide by 4, then multiply by 100.",
        example: { question: "36 × 25", answer: 900, steps: ["36 ÷ 4 = 9", "9 × 100 = 900"] },
      },
      {
        id: "double-halve",
        title: "Double and halve",
        rule: "Halving one number and doubling the other keeps the product the same. Repeat until one of them is easy.",
        example: { question: "16 × 35", answer: 560, steps: ["16 × 35 = 8 × 70", "8 × 70 = 560"] },
      },
      {
        id: "near-100",
        title: "Both near 100",
        rule: "Find how far each number is below 100. Take one gap from the other number for the first part, and multiply the gaps for the last two digits.",
        example: { question: "97 × 96", answer: 9312, steps: ["Gaps: 3 and 4", "97 − 4 = 93", "3 × 4 = 12, so 93 | 12", "9312"] },
      },
      {
        id: "around-middle",
        title: "Either side of a round number",
        rule: "When two numbers are the same distance from a round number, square the round number and take away the square of the distance.",
        example: { question: "48 × 52", answer: 2496, steps: ["Both are 2 from 50", "50² = 2500", "2500 − 2² = 2496"] },
      },
    ],
  },
  {
    id: "addition",
    title: "Addition and subtraction",
    skill: "addition",
    tips: [
      {
        id: "round-adjust",
        title: "Round, then adjust",
        rule: "Round one number to a friendly ten, add, then put back what you rounded by.",
        example: { question: "47 + 38", answer: 85, steps: ["47 + 40 = 87", "87 − 2 = 85"] },
      },
      {
        id: "left-to-right",
        title: "Add from the left",
        rule: "Add the hundreds, then the tens, then the ones, keeping a running total. You say the answer in the order you work it out.",
        example: { question: "456 + 327", answer: 783, steps: ["400 + 300 = 700", "700 + 50 + 20 = 770", "770 + 6 + 7 = 783"] },
      },
      {
        id: "from-1000",
        title: "Take away from 1000",
        rule: "Take every digit from 9, except the last, which you take from 10.",
        example: { question: "1000 − 374", answer: 626, steps: ["9 − 3 = 6", "9 − 7 = 2", "10 − 4 = 6", "626"] },
      },
      {
        id: "count-up",
        title: "Count up to subtract",
        rule: "Treat a subtraction as a gap: count up from the smaller number to a round number, then on to the larger one.",
        example: { question: "82 − 57", answer: 25, steps: ["57 → 60 is 3", "60 → 82 is 22", "3 + 22 = 25"] },
      },
    ],
  },
  {
    id: "division",
    title: "Division",
    skill: "division",
    tips: [
      {
        id: "divide-5",
        title: "Divide by 5",
        rule: "Double the number, then divide by 10.",
        example: { question: "340 ÷ 5", answer: 68, steps: ["340 × 2 = 680", "680 ÷ 10 = 68"] },
      },
      {
        id: "halve-twice",
        title: "Divide by 4 or 8",
        rule: "Dividing by 4 is halving twice; by 8, three times.",
        example: { question: "264 ÷ 8", answer: 33, steps: ["264 → 132", "132 → 66", "66 → 33"] },
      },
      {
        id: "split",
        title: "Split the number",
        rule: "Break the number into parts that each divide easily, then add the answers.",
        example: { question: "156 ÷ 6", answer: 26, steps: ["156 = 120 + 36", "120 ÷ 6 = 20, 36 ÷ 6 = 6", "20 + 6 = 26"] },
      },
    ],
  },
  {
    id: "percentages",
    title: "Percentages",
    skill: "percentage",
    tips: [
      {
        id: "swap",
        title: "Swap them round",
        rule: "a% of b is the same as b% of a. Pick whichever is easier.",
        example: { question: "8% of 50", answer: 4, steps: ["8% of 50 = 50% of 8", "Half of 8 is 4"] },
      },
      {
        id: "ten-percent",
        title: "Build from 10%",
        rule: "Find 10% by moving the decimal point one place, then build other percentages from it: 5% is half, 15% is 10% + 5%.",
        example: { question: "15% of 240", answer: 36, steps: ["10% of 240 = 24", "5% is half: 12", "24 + 12 = 36"] },
      },
    ],
  },
  {
    id: "squares",
    title: "Squares",
    skill: "square",
    tips: [
      {
        id: "ending-5",
        title: "Squares ending in 5",
        rule: "Multiply the tens digit by the next number up, then write 25 after it.",
        example: { question: "65 × 65", answer: 4225, steps: ["6 × 7 = 42", "Write 25 after it: 4225"] },
      },
      {
        id: "next-square",
        title: "From a square you know",
        rule: "To go from n² to (n + 1)², add n and n + 1.",
        example: { question: "41 × 41", answer: 1681, steps: ["40² = 1600", "1600 + 40 + 41 = 1681"] },
      },
    ],
  },
];

/** Works out an example's question, so the test can check its answer: ×, ÷, +, − and "a% of b". */
export function evaluate(question: string): number {
  const percent = /^(\d+(?:\.\d+)?)% of (\d+(?:\.\d+)?)$/.exec(question.trim());
  if (percent) return (Number(percent[1]) * Number(percent[2])) / 100;
  const tokens = question.trim().split(/\s+/);
  let value = Number(tokens[0]);
  for (let i = 1; i < tokens.length; i += 2) {
    const n = Number(tokens[i + 1]);
    const op = tokens[i];
    value = op === "+" ? value + n : op === "−" ? value - n : op === "×" ? value * n : op === "÷" ? value / n : NaN;
  }
  return value;
}
