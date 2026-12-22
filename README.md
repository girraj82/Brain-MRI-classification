# BrainLens | Brain MRI classification lab

A local, four-class inference and interpretability project. The engineering contribution is the inference pipeline, interactive viewer, sensitivity analysis, evaluation tooling and integration tests. The web app uses a third-party checkpoint. The notebook trains and evaluates four model configurations locally.

[View the executed notebook](BrainLens.ipynb) · [Compare all four runs](results/all_models.json)

## Training notebook

Create a local notebook environment on Windows with Python 3.12.

    py -3.12 -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements-notebook.txt
    .\.venv\Scripts\python.exe -m ipykernel install --user --name brainlens --display-name "BrainLens (Python 3.12)"
    .\Jupyter.cmd

Open [BrainLens.ipynb](BrainLens.ipynb) in VS Code with the Jupyter extension and select the local .venv/Scripts/python.exe kernel. Run All from the BrainLens folder. On a fresh machine, create a Python 3.12 environment and install the pinned dependencies with python -m pip install -r requirements-notebook.txt.

The notebook reads [Brain Tumor MRI Dataset](https://www.kaggle.com/datasets/masoudnickparvar/brain-tumor-mri-dataset) from data/mri/Training and data/mri/Testing, or downloads it with KaggleHub when absent. Each split has glioma, meningioma, notumor and pituitary folders. Dataset files and generated checkpoints stay out of Git. Check the source terms before distributing example images or notebook outputs.

The compact grayscale CNN trains from scratch. Its 96 × 96 input and PyTorch checkpoint differ from the app's 224 × 224 RGB ResNet-50. Running the notebook updates artifacts/cnn.pt and artifacts/metrics.json without changing the app. The split is image-level. Patient overlap and near duplicates remain possible.

The transfer experiment downloads torchvision ResNet-50 ImageNet V2 weights on first use and trains a linear head on frozen features. It writes artifacts/resnet50_head.pt and artifacts/comparison.json. The head requires the matching ImageNet backbone. The web model remains unchanged.

### Fine-tuning results on 1,579 test slices

| Training approach | Test accuracy | Macro F1 |
|---|---:|---:|
| Compact CNN from scratch | 75.55% | 0.7405 |
| Frozen ResNet-50 with a linear head | 83.91% | 0.8327 |
| ResNet-50 with its last bottleneck trained | 88.47% | 0.8822 |
| **ResNet-50 with its full final stage trained** | **92.21%** | **0.9205** |

The full final stage classified **1,456 of 1,579** slices correctly, gaining 8.30 percentage points over the frozen model. Meningioma recall rose from 65.9% to 84.6%. Glioma and meningioma still account for 119 of 123 errors.

Validation macro F1 selected epoch 6. Accuracy dropped from 98.49% on validation to 92.21% on the reused test set. The second experiment followed a review of earlier test performance, and preprocessing changed between runs. These exploratory results cannot isolate the effect of augmentation or establish accuracy on independent patients.

The notebook caches intermediate feature maps under artifacts/maps and artifacts/stage_maps. Allow about 5 GB for the caches and checkpoints. The two trained components are artifacts/resnet50_finetuned.pt and artifacts/resnet50_stage4.pt. Each requires the matching frozen ImageNet prefix and preprocessing from its notebook section. The four-run comparison is in artifacts/all_models.json. The deployed ONNX model remains separate.

## Run on Windows

Install Node.js 26 and run the following from the cloned project in PowerShell.

    ./setup.ps1
    npm.cmd test
    npm.cmd start

Open http://127.0.0.1:3210 and stop with Ctrl+C. Subsequent launches can use Start.cmd. Setup installs locked dependencies and downloads the ONNX model and eight gallery samples from the sources below with SHA-256 verification. The web app runs locally and requires the Node server.

## Demo walkthrough

1. Compare samples 1 and 4. The top score is much less decisive on 4. Look at the runner-up and margin before interpreting a label.
2. Toggle Activation map to inspect the top class's 7 × 7 output. Color intensity is scaled within the image.
3. Choose Show sensitivity. Each of 16 non-overlapping patches is replaced with the training normalization mean in a separate forward pass. Orange encodes positive changes in baseline score minus masked score. Hover for signed differences. This perturbation can itself create artifacts.
4. Save JSON for the current run. Scores follow labels array order. cam and drops are row-major. drops is empty in standard mode. No source image is exported.

## Pipeline and API

Node HTTP on loopback → Sharp orientation correction and RGB resize to 224 × 224 → ImageNet channel normalization → float32 NCHW → ResNet-50 via ONNX Runtime CPU. The graph directly returns probs and cams. Preprocessing may differ from the author's interpolation and cropping. The server accepts one inference request at a time, without application-level image storage.

POST raw JPEG or PNG bytes to /predict or /explain. Example in PowerShell

    curl.exe --data-binary "@samples/4.jpg" http://127.0.0.1:3210/explain

## Evaluation

Run npm test for real inference on eight distinct images, masking consistency, malformed and oversized input handling, and metric arithmetic. These are functional checks. The sample filenames provide no verified ground truth.

For an independent evaluation, place labeled held-out images in data/test/{glioma,meningioma,notumor,pituitary}/ then run

    node evaluate.js data/test > evaluation.json

Rows represent true classes and columns represent predictions. Reports include accuracy, macro F1, precision, recall and support. Undefined precision counts as zero. The evaluator rejects exact byte duplicates. Check patient separation, near duplicates and overlap with the model's training data separately. The notebook evaluates separate checkpoints. Its results do not benchmark the deployed ONNX model.

## Provenance and scope

- [Original project and sample source](https://github.com/shsarv/Machine-Learning-Projects/tree/main/BRAIN%20TUMOR%20DETECTION%20%5BEND%202%20END%5D). Its linked checkpoint was unavailable. This implementation changes the runtime, preprocessing and label order to match the replacement model.
- [david-b59/brain-tumor-classifier](https://huggingface.co/david-b59/brain-tumor-classifier/tree/7047d907eaefc9b8e8a9d993c49c84e34f2ad489), marked MIT by the author. The dashboard's confusion matrix and accuracy come from the publisher's config.json. The deployed ResNet-50 was trained by the publisher. Neither model is clinically validated.

Use only de-identified demonstration images. This closed-set model assigns a label even to unrelated inputs. Scores are uncalibrated for local use. Neither overlay establishes tumor location. No DICOM, volumetric analysis or clinical decision support. Keep the server local.


