#!/usr/bin/env python3
"""An optional, dependency-free Tkinter version of Drape & Dew's Dewdrop Dash."""
import random
import tkinter as tk
from tkinter import ttk

CELL = 22
GRID = 20
BOARD = CELL * GRID


class DewdropDash:
    def __init__(self, window):
        self.window = window
        self.window.title("Dewdrop Dash · Drape & Dew")
        self.window.resizable(False, False)
        self.window.configure(bg="#faf7f2")
        self.score = 0
        self.best = 0
        self.running = False
        self.game_over = False
        self.timer = None
        self.status = tk.StringVar(value="Press Start, then steer with the arrow keys or WASD.")
        self.points = tk.StringVar(value="Score  00     Best  00")

        header = tk.Frame(window, bg="#faf7f2", padx=18, pady=12)
        header.pack(fill="x")
        tk.Label(header, text="DRAPE & DEW · MINI GAME", bg="#faf7f2", fg="#8b5b63",
                 font=("Arial", 9, "bold")).pack(anchor="w")
        tk.Label(header, text="Dewdrop Dash", bg="#faf7f2", fg="#342b2a",
                 font=("Georgia", 21)).pack(anchor="w", pady=(3, 0))
        tk.Label(header, textvariable=self.status, bg="#faf7f2", fg="#82766f",
                 font=("Arial", 9), wraplength=430).pack(anchor="w", pady=(5, 0))

        self.canvas = tk.Canvas(window, width=BOARD, height=BOARD, bg="#f5f0e7",
                                highlightthickness=1, highlightbackground="#e6d9d0")
        self.canvas.pack(padx=18, pady=2)
        self.canvas.bind("<KeyPress>", self.on_key)
        self.canvas.bind("<Button-1>", lambda _event: self.canvas.focus_set())

        footer = tk.Frame(window, bg="#faf7f2", padx=18, pady=12)
        footer.pack(fill="x")
        tk.Label(footer, textvariable=self.points, bg="#faf7f2", fg="#684656",
                 font=("Arial", 10, "bold")).pack(anchor="w", pady=(0, 8))
        actions = tk.Frame(footer, bg="#faf7f2")
        actions.pack(anchor="w")
        ttk.Button(actions, text="Start / Resume", command=self.start).pack(side="left", padx=(0, 6))
        ttk.Button(actions, text="Pause", command=self.pause).pack(side="left", padx=6)
        ttk.Button(actions, text="New round", command=lambda: self.reset(start=True)).pack(side="left", padx=6)
        tk.Label(footer, text="Collect the star charms. Avoid the edge and your trail.",
                 bg="#faf7f2", fg="#93877f", font=("Arial", 8)).pack(anchor="w", pady=(9, 0))

        self.reset()
        self.canvas.focus_set()

    def reset(self, start=False):
        if self.timer:
            self.window.after_cancel(self.timer)
            self.timer = None
        self.running = False
        self.game_over = False
        self.score = 0
        self.snake = [(7, 10), (6, 10), (5, 10)]
        self.direction = (1, 0)
        self.next_direction = (1, 0)
        self.spawn_charm()
        self.update_points()
        self.status.set("Collect the little star charms. Mind the edges and your trail.")
        self.draw()
        if start:
            self.start()

    def spawn_charm(self):
        free = [(x, y) for y in range(GRID) for x in range(GRID) if (x, y) not in self.snake]
        self.charm = random.choice(free) if free else None

    def update_points(self):
        self.points.set(f"Score  {self.score:02d}     Best  {self.best:02d}")

    def start(self):
        if self.game_over:
            self.reset()
        if self.running:
            return
        self.running = True
        self.status.set("You’re on a roll — collect another charm.")
        self.tick()
        self.canvas.focus_set()

    def pause(self):
        if not self.running:
            return
        self.running = False
        if self.timer:
            self.window.after_cancel(self.timer)
            self.timer = None
        self.status.set("Paused. Your little loop is waiting.")

    def on_key(self, event):
        keys = {"Up": (0, -1), "w": (0, -1), "Down": (0, 1), "s": (0, 1),
                "Left": (-1, 0), "a": (-1, 0), "Right": (1, 0), "d": (1, 0)}
        choice = keys.get(event.keysym)
        if choice and choice != (-self.direction[0], -self.direction[1]):
            self.next_direction = choice
        if event.keysym == "space":
            self.start() if not self.running else self.pause()

    def tick(self):
        if not self.running:
            return
        self.direction = self.next_direction
        hx, hy = self.snake[0]
        dx, dy = self.direction
        head = (hx + dx, hy + dy)
        eating = head == self.charm
        collision_body = self.snake if eating else self.snake[:-1]
        if (head[0] < 0 or head[1] < 0 or head[0] >= GRID or head[1] >= GRID
                or head in collision_body):
            self.finish()
            return
        self.snake.insert(0, head)
        if eating:
            self.score += 1
            self.best = max(self.best, self.score)
            self.update_points()
            if len(self.snake) == GRID * GRID:
                self.finish("Perfect loop! You filled the whole board.")
                return
            self.spawn_charm()
            self.status.set("Nice catch. Keep the loop going.")
        else:
            self.snake.pop()
        self.draw()
        self.timer = self.window.after(max(82, 146 - (self.score // 4) * 6), self.tick)

    def finish(self, message=None):
        self.running = False
        self.game_over = True
        self.timer = None
        self.status.set(message or f"Lovely run — you collected {self.score} charm(s). Try another?")
        self.draw(end=True)

    def draw(self, end=False):
        self.canvas.delete("all")
        self.canvas.create_rectangle(0, 0, BOARD, BOARD, fill="#f7f3eb", outline="")
        for line in range(GRID + 1):
            position = line * CELL
            self.canvas.create_line(position, 0, position, BOARD, fill="#e7e8dd")
            self.canvas.create_line(0, position, BOARD, position, fill="#e7e8dd")
        if self.charm:
            x, y = self.charm
            cx, cy = x * CELL + CELL / 2, y * CELL + CELL / 2
            self.canvas.create_oval(cx - 8, cy - 8, cx + 8, cy + 8,
                                    fill="#ad6673", outline="#fff8ed", width=2)
            self.canvas.create_text(cx, cy, text="✦", fill="#fff8e7", font=("Georgia", 11, "bold"))
        for index, (x, y) in enumerate(self.snake):
            cx, cy = x * CELL + CELL / 2, y * CELL + CELL / 2
            radius = 9 if index == 0 else max(6, 9 - index // 12)
            colour = "#657e68" if index == 0 else ("#d7958d" if index % 2 else "#e7b8a9")
            self.canvas.create_oval(cx - radius, cy - radius, cx + radius, cy + radius,
                                    fill=colour, outline="#fffaf4", width=2)
            if index == 0:
                self.canvas.create_text(cx, cy, text="d", fill="#fff8ef", font=("Georgia", 11, "italic"))
        if end:
            self.canvas.create_rectangle(0, 0, BOARD, BOARD, fill="#4d3c40", stipple="gray50", outline="")
            self.canvas.create_text(BOARD / 2, BOARD / 2 - 9, text="Lovely little run",
                                    fill="#fffaf4", font=("Georgia", 17, "bold"))
            self.canvas.create_text(BOARD / 2, BOARD / 2 + 17, text="Choose New round to play again",
                                    fill="#fffaf4", font=("Arial", 10))


def main():
    window = tk.Tk()
    DewdropDash(window)
    window.mainloop()


if __name__ == "__main__":
    main()
