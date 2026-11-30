import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Button, LanguageSelector } from "@/components/common";
import { VyomaOrb } from "@/components/voice/VyomaOrb";

describe("VYOMA Design System Components", () => {
  it("renders Button and handles clicks", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Start Learning</Button>);
    const btn = screen.getByRole("button", { name: /start learning/i });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders VyomaOrb with voice state attribute and click handler", () => {
    const onClick = vi.fn();
    render(
      <VyomaOrb
        state="LISTENING"
        audioLevel={0.6}
        size="md"
        onClick={onClick}
        ariaLabel="Activate Voice Orb"
      />
    );
    const orb = screen.getByRole("button", { name: "Activate Voice Orb" });
    expect(orb).toHaveAttribute("data-voice-state", "LISTENING");
    fireEvent.click(orb);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("allows selecting all 6 Indian and English languages", () => {
    const onChange = vi.fn();
    render(<LanguageSelector value="en" onChange={onChange} />);
    const select = screen.getByLabelText(/select learning language/i) as HTMLSelectElement;
    expect(select.options).toHaveLength(6);
    fireEvent.change(select, { target: { value: "hi" } });
    expect(onChange).toHaveBeenCalledWith("hi");
  });
});
