import { describe,expect,it } from "vitest";
import { createQuestionTimer,formatElapsed } from "./timer";
describe("active answer timer",()=>{
  it("counts only visible active intervals and does not double count on pause or finish",()=>{
    let now=0;const t=createQuestionTimer(()=>now);
    now=5000;t.resume();now=6500;t.resume();now=8000;t.pause();now=10000;t.pause();
    now=25000;t.resume();now=27000;expect(t.finish()).toBe(5000);
    now=50000;t.resume();t.pause();expect(t.finish()).toBe(5000);
  });
  it("resets for each new question and formats duration without negative output",()=>{
    let now=100;const first=createQuestionTimer(()=>now);first.resume();now=2500;expect(first.finish()).toBe(2400);
    const next=createQuestionTimer(()=>now);now=3000;expect(next.finish()).toBe(0);
    expect(formatElapsed(62300)).toBe("1分02秒");expect(formatElapsed(1600)).toBe("2秒");expect(formatElapsed(-1)).toBe("0秒");
  });
});
