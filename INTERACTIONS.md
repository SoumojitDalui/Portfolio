# Interactive desk study

I tested the [live room](https://felixrieseberg.com/) with sound disabled and read the author’s [build notes](https://felixrieseberg.com/made-by-mechanical-means/). This inventory covers the public interface, shortcuts and terminal menus I could find. The author’s HELP screen also mentions unlisted commands. I did not audit the source or try to discover every secret.

| Reference behavior | Translation to Soumojit’s apartment |
| --- | --- |
| Center monitor shows loading progress, then offers entry and a sound switch. | A powered workstation shows the portfolio immediately. Sound starts on request. |
| Name returns to desk. About, Work, Posts and Online select destinations and update the URL. | Home returns to the Personal Terminal menu. The tab bar links Profile, Projects, Career, Contact and Terminal. Escape or Desk returns to the desk. |
| Pointer movement shifts the view. Hovering a selectable item gives a short label. Clicking moves the camera or operates the object. | Perspective camera, ray-picked models, localized hover hints, keyboard and touch controls. |
| Window shows a moving city with lights, traffic, rain and depth. | A path-traced New York street in 2077, played as a seamless loop beyond a framed window, with taxis, flying vehicles, a club, an arena, food carts, a rooftop clock with the real time, a sign with an editable message and live New York weather. Select the clock to preview lighting, weather and seasons or change the forecast location. Select the window to lean out, drag to turn and scroll to zoom up to 2.6×. |
| Z focuses the monitor. The face has input buttons, lamps and adjustment controls. | Z or the central display focuses the monitor. 1–6 control the feed and diagnostic modes. |
| 1 home, 2 work, 3 teletext posts, 4 underscan, 5 horizontal and vertical delay, 6 blue channel only. | 1 home, 2 project files, 3 Career, 4 reduced raster, 5 sync offset, 6 blue channel. Press R or select the physical switch beside the keyboard to toggle the room lights. |
| Tapes show names on their spines. Selecting a tape loads the deck, changes playback and raises a notepad. | Select Projects on the workstation. Selecting a file shows details and its repository on the same screen. |
| Notepad contains work history, projects, media, active selection, description, dates and outbound link. Choose another entry or put it down with Escape. | Project catalog with descriptions, stacks and repositories. Experience lives in Career. Escape and the return control restore the desk. |
| Posts are paginated teletext with arrow navigation and Enter to read. | Career shows experience, degrees and coursework together. Left and right arrows switch between LTIMindtree highlights. |
| About switches to a second PC. Its reader offers scroll, Space, L for links and Q to quit. | The computer offers a profile, links and a command prompt. |
| Online simulates a modem connection. A key skips dialing. The BBS offers numbered links, L and Q to hang up. | Contact opens immediately with numbered links and a copy email control. Q opens Terminal. |
| C opens the old computer with keyboard input, function key shortcuts and a command line. | C opens a local terminal with typed commands and clickable shortcuts. F1–F4 select Help, Files, Run and City where the browser allows. FILES lists projects and RUN 07 opens the seventh. SNAKE or RUN launches Signal Runner. Use the arrow keys, Space and Q or the on-screen buttons. |
| M opens the CD player. Left/right change songs, up/down change volume, Space pauses, Escape returns. | The sound button in the corner plays or stops the music. There is no radio on the desk. The lamp toggles its light and a click on the coffee cup takes a sip; an empty cup is replaced by a fresh one. |
| Escape or an explicit return control backs out. Contextual shortcut text changes. Credits and sound controls stay nearby. | Contextual shortcuts, Escape, return control, information and audio settings. |
| Lo-fi route offers ordinary links and a static layout for slower devices. | Plain résumé and the earlier panorama stay available. WebGL failure uses the panorama. |

## Deeper features of the reference

The public BASIC prompt advertises ABOUT, ONLINE, HELP, FILES, RUN, OPTIONS, DEBUG and DEMO. FILES lists small programs including Snake, Blocks, Zombie, Guess, Cute and a tab demo. The help menu lists editing and execution commands including LIST, NEW, EDIT, AUTO, TRON, TROFF, SAVE, RENUM, DELETE, CONT, Ctrl+C, and BASIC statements for arithmetic, input, loops, subroutines, arrays, text, sound and display. OPTIONS offers film music, rendering quality, anti-aliasing and glow preferences. The author describes custom film sequences, original music, lighting and object modeling in the build article.

The apartment uses its own scene, projects, synth and terminal software. It does not embed the reference’s code, films, game collection or BASIC runtime. Its command line is local and limited to portfolio actions. No command is sent to a shell.
