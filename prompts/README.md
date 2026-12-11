# Creator prompts

Three prompts for making one AI creator and keeping the same face in every ad. They are the ones used for the example character sheet and clip shown in the main README.

| File | What it is for |
| --- | --- |
| `creator-photo.json` | One detailed photo prompt: face, hair, clothes, place, pose, light and camera. A worked example you edit field by field. |
| `character-sheet.txt` | Turns the photo you picked into a six-panel sheet: front, side and back, full body and close up. |
| `talking-video.txt` | A one-take talking clip for a video model that takes a reference image and makes sound. |

## The order

1. **Creator photo.** Edit `creator-photo.json` to describe an adult who does not exist. Paste it into an image model that accepts reference images. Generate 4 pictures from the same prompt and keep the best one.
2. **Character sheet.** Attach that one picture and paste `character-sheet.txt`. Fill in the outfit line first.
3. **Use the creator in Runady.** Upload the picture to the Actor Image node of a template, or save the person as a character so every workflow can reuse them.
4. **Optional one-take video.** Attach the picture as Image 1 and paste `talking-video.txt` with your own lines in the `{ }` slots. Keep each line short and the camera still.

Reusing one reference picture is what keeps the same face across videos. Making a new picture for every scene gives you a new person every time.

## Notes

- Text in `[square brackets]` is yours to replace.
- The example clip was made with Seedance 2 from a single reference picture.
- Only make people who do not exist, and do not copy a real person's face.
