# Third-party notices – split a song

| Work                                                               | Used for                                     | Licence        | Source                                                    |
| ------------------------------------------------------------------ | -------------------------------------------- | -------------- | --------------------------------------------------------- |
| ONNX Runtime Web 1.31.1, Copyright Microsoft Corporation           | computes the model, a part of the app        | MIT            | https://github.com/microsoft/onnxruntime                  |
| Spleeter, model `4stems`, Copyright Deezer SA                      | takes songs apart; **not** a part of the app | MIT, see below | https://github.com/deezer/spleeter                        |
| spleeter-4stems-onnx, its conversion to ONNX, based on sherpa-onnx | the files the user loads                     | Apache-2.0     | https://huggingface.co/Best-Practice/spleeter-4stems-onnx |

The model is neither in the repository nor in the app. The user loads it from Hugging Face, at one fixed state, after a press of a
button that says so; `files.ts` holds the SHA-256 of each file.

**Licence of the model:** the paper of its authors says “Spleeter source code and pre-trained models are available on github and
distributed under a MIT license” (R. Hennequin, A. Khlif, F. Voituret, M. Moussallam, Journal of Open Source Software 5(50), 2154, 2020). The README of
Spleeter names only the code, and a question about it (deezer/spleeter issue 898) has no answer yet.

**Why not Demucs,** which splits better: its author wrote that the weights are for research only (facebookresearch/demucs issue 327)
and that their licence is not clear (its README).

How the shares are made of what the model says (`split.ts`) follows the description of Spleeter and of the conversion, written anew.
