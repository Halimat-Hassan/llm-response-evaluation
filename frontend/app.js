// Loopback-only backend for the local evaluation prototype.
const API_BASE_URL = "http://127.0.0.1:8000";

// Finds the scenario dropdown on the webpage using its HTML id.
const scenarioSelect = document.getElementById("scenario-select");

// Finds the visible custom scenario chooser and its option area.
const scenarioPickerButton = document.getElementById("scenario-picker-button");
const scenarioPickerText = document.getElementById("scenario-picker-text");
const scenarioOptions = document.getElementById("scenario-options");

// Finds the custom prompt text box on the webpage.
const customPromptBox = document.getElementById("custom-prompt");

// Finds the model dropdown on the webpage.
const modelSelect = document.getElementById("model-select");

// Finds the display box where selected scenario details will appear.
const scenarioDisplay = document.querySelector(".scenario-display");

// Finds the Generate Response button on the webpage.
const generateResponseButton = document.getElementById("generate-response-button");

// Finds the box where the generated LLM response will appear.
const generatedResponseBox = document.getElementById("generated-response");

// Finds the Evaluate Response button that opens or closes the scoring form.
const evaluateResponseButton = document.getElementById("evaluate-response-button");

// Finds the hidden evaluation form.
const evaluationForm = document.getElementById("evaluation-form");

// Finds the small Close button inside the evaluation form.
const closeEvaluationButton = document.getElementById("close-evaluation-button");

// Finds the Save button inside the evaluation form.
const saveEvaluationButton = document.getElementById("save-evaluation-button");

// Finds the five hidden values that store the selected response-quality scores.
const scoreSelects = document.querySelectorAll(".score-select");

// Finds the visible one-click rating buttons for all five criteria.
const scoreOptionButtons = document.querySelectorAll(".score-option");

// Finds the run selector used for repeated testing.
const runNumberSelect = document.getElementById("run-number-select");

// Finds the optional comment text box.
const evaluationCommentBox = document.getElementById("evaluation-comment");

// Finds the two clearly labelled response-score results.
const responseTotalValue = document.getElementById("response-total-value");
const averageRatingValue = document.getElementById("average-rating-value");

// Finds the table body where saved evaluations will be displayed.
const evaluationsTableBody = document.getElementById("evaluations-table-body");

// Finds the table body used for standalone consistency comparisons.
const consistencyTableBody = document.getElementById("consistency-table-body");

// Finds the Saved Evaluations button beside Evaluate Response.
const toggleEvaluationsButton = document.getElementById("toggle-evaluations-button");

// Finds the wrapper around the saved evaluations table.
const evaluationsTableWrapper = document.getElementById("evaluations-table-wrapper");

// Finds the controlled correction panel and its editable human-entered fields.
const editEvaluationPanel = document.getElementById("edit-evaluation-panel");
const editEvaluationContext = document.getElementById("edit-evaluation-context");
const editScoreSelects = document.querySelectorAll(".edit-score-select");
const editEvaluationCommentBox = document.getElementById("edit-evaluation-comment");
const editResponseTotalValue = document.getElementById("edit-response-total-value");
const editAverageRatingValue = document.getElementById("edit-average-rating-value");
const saveEvaluationCorrectionButton = document.getElementById("save-evaluation-correction-button");
const cancelEditEvaluationButton = document.getElementById("cancel-edit-evaluation-button");

// Finds the inline similarity step shown inside the Run 2 scoring form.
const runTwoSimilaritySection = document.getElementById("run-two-similarity-section");
const inlineSimilarityScore = document.getElementById("inline-similarity-score");
const inlineSimilarityComment = document.getElementById("inline-similarity-comment");
const inlineRunOneResponse = document.getElementById("inline-run-1-response");
const inlineRunTwoResponse = document.getElementById("inline-run-2-response");

// Stores the scenarios after they are loaded from the backend.
// This starts as an empty list, then gets filled by loadScenarios().
let loadedScenarios = [];

// Tracks whether the currently open evaluation has already been saved.
// This prevents the same evaluation being saved twice by accident.
let currentEvaluationSaved = false;

// Stores the plain generated response so the original text can be saved without HTML.
let currentGeneratedResponse = "";

// Stores the exact scenario and model details used for the current generated response.
// This prevents later dropdown changes from being attached to the wrong response.
let currentGenerationContext = null;

// Stores the saved Run 1 record while the evaluator scores a new Run 2.
let currentInlineRunOne = null;

// Stores the timer used to hide the temporary save pop-up message.
let saveToastTimer = null;

// Stores the saved record currently open in the correction panel.
let currentEditingEvaluation = null;

// Escapes HTML characters before any response formatting is added.
// This prevents model output from being treated as webpage code.
function escapeHtml(text) {
    return String(text)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

// Displays Markdown-style **bold text** as bold and preserves line breaks.
function formatGeneratedResponse(text) {
    return escapeHtml(text)
        .replace(/\*\*([\s\S]+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\r?\n/g, "<br>");
}

// Updates the response display and keeps its visual state clear.
function showGeneratedResponse(message, state = "response") {
    const isResponse = state === "response";

    currentGeneratedResponse = isResponse ? message : "";
    generatedResponseBox.classList.toggle("is-placeholder", state === "placeholder");
    generatedResponseBox.classList.toggle("is-generating", state === "generating");

    if (isResponse) {
        generatedResponseBox.innerHTML = formatGeneratedResponse(message);
        return;
    }

    generatedResponseBox.textContent = message;
}

// Shows a temporary pop-up message after saving or after a duplicate save click.
function showSaveToast(message) {
    let saveToast = document.getElementById("save-toast");

    // Create the pop-up only when it is needed, so it does not permanently sit in the form.
    if (!saveToast) {
        saveToast = document.createElement("div");
        saveToast.id = "save-toast";
        saveToast.className = "save-toast";
        document.body.appendChild(saveToast);
    }

    saveToast.textContent = message;
    saveToast.classList.add("show");

    clearTimeout(saveToastTimer);
    saveToastTimer = setTimeout(function () {
        saveToast.classList.remove("show");
    }, 2500);
}

// Closes the scenario list and resets the arrow's accessibility state.
function closeScenarioOptions() {
    scenarioOptions.hidden = true;
    scenarioPickerButton.setAttribute("aria-expanded", "false");
}

// Selects one custom dropdown option while preserving the existing hidden value.
function chooseScenario(scenarioId, scenarioLabel) {
    scenarioSelect.value = scenarioId;
    scenarioPickerText.textContent = scenarioLabel;
    closeScenarioOptions();
    showSelectedScenario();
}

// Adds one clickable row to the custom scenario list.
function addScenarioPickerOption(scenarioId, scenarioLabel) {
    const optionButton = document.createElement("button");
    optionButton.type = "button";
    optionButton.className = "scenario-option";
    optionButton.setAttribute("role", "option");
    optionButton.textContent = scenarioLabel;

    optionButton.addEventListener("click", function (event) {
        event.stopPropagation();
        chooseScenario(String(scenarioId), scenarioLabel);
    });

    scenarioOptions.appendChild(optionButton);
}

// Loads predefined scenarios from the backend API.
async function loadScenarios() {
    const response = await fetch(`${API_BASE_URL}/scenarios`);
    loadedScenarios = await response.json();

    // Start the custom list with an option that clears the current selection.
    scenarioOptions.innerHTML = "";
    addScenarioPickerOption("", "Select a scenario");

    // Loop: adds each scenario to both the hidden value holder and visible custom list.
    loadedScenarios.forEach(function (scenario) {
        const option = document.createElement("option");
        const scenarioLabel = `${scenario.category} - ${scenario.persona}`;

        option.value = scenario.id;
        option.textContent = scenarioLabel;
        scenarioSelect.appendChild(option);
        addScenarioPickerOption(scenario.id, scenarioLabel);
    });
}

// Finds the selected approved scenario using its string ID, such as S01.
function getSelectedScenario() {
    return loadedScenarios.find(function (scenario) {
        return String(scenario.id) === scenarioSelect.value;
    });
}

// Shows the selected scenario details in the display box.
function showSelectedScenario() {
    const selectedScenario = getSelectedScenario();

    // Conditional statement: if no real scenario is selected, hide the display box.
    if (!selectedScenario) {
        scenarioDisplay.style.display = "none";
        scenarioDisplay.innerHTML = "";
        customPromptBox.disabled = false;
        return;
    }

    // A selected predefined scenario disables the custom prompt box.
    customPromptBox.value = "";
    customPromptBox.disabled = true;

    // Show the scenario display box after a real scenario is selected.
    scenarioDisplay.style.display = "block";

    scenarioDisplay.innerHTML = `
        <h3>Selected Scenario</h3>
        <p><strong>Scenario ID:</strong> ${selectedScenario.id}</p>
        <p><strong>Persona:</strong> ${selectedScenario.persona}</p>
        <p><strong>Category:</strong> ${selectedScenario.category}</p>
        <p><strong>Prompt:</strong> ${selectedScenario.prompt}</p>
    `;
}

// Disables the scenario dropdown if the user types a custom prompt.
function handleCustomPromptInput() {
    if (customPromptBox.value.trim() !== "") {
        scenarioSelect.value = "";
        scenarioSelect.disabled = true;
        scenarioPickerText.textContent = "Select a scenario";
        scenarioPickerButton.disabled = true;
        closeScenarioOptions();
        scenarioDisplay.style.display = "none";
        scenarioDisplay.innerHTML = "";
        return;
    }

    scenarioSelect.disabled = false;
    scenarioPickerButton.disabled = false;
}

// Gets the prompt that should be sent for response generation.
function getPromptForGeneration() {
    const customPrompt = customPromptBox.value.trim();

    if (customPrompt !== "") {
        return customPrompt;
    }

    const selectedScenario = getSelectedScenario();

    if (selectedScenario) {
        return selectedScenario.prompt;
    }

    return "";
}

// Keeps rating values short and readable, such as 4.6 instead of 4.60.
function formatRating(value) {
    return String(Number(Number(value).toFixed(2)));
}

// Selects one saved score in a visible rating group.
function setScoreOptionGroupValue(scoreTargetId, scoreValue) {
    const scoreInput = document.getElementById(scoreTargetId);
    scoreInput.value = String(scoreValue);

    scoreOptionButtons.forEach(function (scoreOptionButton) {
        if (scoreOptionButton.dataset.scoreTarget === scoreTargetId) {
            const isSelected = scoreOptionButton.dataset.score === String(scoreValue);
            scoreOptionButton.classList.toggle("selected", isSelected);
            scoreOptionButton.setAttribute("aria-pressed", String(isSelected));
        }
    });
}

// Changes the saved number into the matching plain-language similarity level.
function getSimilarityLabel(score) {
    const similarityLevels = {
        1: "Different",
        2: "Slightly similar",
        3: "Similar",
        4: "Very similar",
        5: "Same"
    };

    return similarityLevels[score] || "Not rated";
}

// Clears the purple choice for one rating group without affecting the others.
function clearScoreOptionGroup(scoreTargetId) {
    scoreOptionButtons.forEach(function (scoreOptionButton) {
        if (scoreOptionButton.dataset.scoreTarget === scoreTargetId) {
            scoreOptionButton.classList.remove("selected");
            scoreOptionButton.setAttribute("aria-pressed", "false");
        }
    });
}

// Enables or disables every visible box connected to one stored score.
function setScoreOptionGroupDisabled(scoreTargetId, isDisabled) {
    scoreOptionButtons.forEach(function (scoreOptionButton) {
        if (scoreOptionButton.dataset.scoreTarget === scoreTargetId) {
            scoreOptionButton.disabled = isDisabled;
        }
    });
}

// Hides and clears the Run 2 similarity step when Run 1 or no run is selected.
function hideInlineSimilaritySection() {
    currentInlineRunOne = null;
    inlineSimilarityScore.value = "";
    inlineSimilarityScore.disabled = false;
    clearScoreOptionGroup("inline-similarity-score");
    setScoreOptionGroupDisabled("inline-similarity-score", false);
    inlineSimilarityComment.value = "";
    inlineRunOneResponse.textContent = "";
    inlineRunTwoResponse.textContent = "";
    runTwoSimilaritySection.hidden = true;
}

// Loads the matching saved Run 1 so similarity can be graded inside the Run 2 form.
async function showInlineSimilaritySection() {
    runTwoSimilaritySection.hidden = false;
    currentInlineRunOne = null;
    inlineSimilarityScore.value = "";
    inlineSimilarityScore.disabled = true;
    clearScoreOptionGroup("inline-similarity-score");
    setScoreOptionGroupDisabled("inline-similarity-score", true);
    inlineSimilarityComment.value = "";
    inlineRunOneResponse.textContent = "Loading saved Run 1...";
    inlineRunTwoResponse.textContent = currentGeneratedResponse;
    updateScoreSummary();

    const response = await fetch(`${API_BASE_URL}/evaluations`);
    const evaluations = await response.json();

    if (runNumberSelect.value !== "2" || !currentGenerationContext) {
        hideInlineSimilaritySection();
        updateScoreSummary();
        return;
    }

    const matchingRunOne = evaluations.find(function (evaluation) {
        return evaluation.run_number === 1
            && evaluation.scenario_id === currentGenerationContext.scenario_id
            && evaluation.model_identifier === currentGenerationContext.model_identifier;
    });

    if (!matchingRunOne) {
        inlineRunOneResponse.textContent = "Save Run 1 for this scenario and model first.";
        showSaveToast("Run 1 must be saved before Run 2 consistency can be graded.");
        updateScoreSummary();
        return;
    }

    currentInlineRunOne = matchingRunOne;
    inlineRunOneResponse.textContent = matchingRunOne.generated_response;
    inlineSimilarityScore.disabled = false;
    setScoreOptionGroupDisabled("inline-similarity-score", false);
    updateScoreSummary();
}

// Changes the visible scoring steps when Run 1 or Run 2 is selected.
async function updateRunNumberWorkflow() {
    const isFinalRunTwo = runNumberSelect.value === "2"
        && currentGenerationContext
        && currentGenerationContext.is_final_test_record;

    if (isFinalRunTwo) {
        await showInlineSimilaritySection();
        return;
    }

    hideInlineSimilaritySection();
    updateScoreSummary();
}

// Calculates the total and average from the five response-quality choices.
function updateScoreSummary() {
    let totalScore = 0;
    let selectedScoreCount = 0;

    // Loop: checks each stored score value one by one.
    scoreSelects.forEach(function (scoreSelect) {
        if (scoreSelect.value !== "") {
            totalScore += Number(scoreSelect.value);
            selectedScoreCount += 1;
        }
    });

    const requiredScoreCount = 5;

    if (selectedScoreCount === requiredScoreCount) {
        const averageScore = totalScore / requiredScoreCount;
        responseTotalValue.textContent = `${totalScore} out of 25`;
        averageRatingValue.textContent = `${formatRating(averageScore)} out of 5`;
    } else {
        responseTotalValue.textContent = "Not complete";
        averageRatingValue.textContent = "Not complete";
    }

    // Save requires only the run, generated response and five main response scores.
    // The separate Run 2 consistency rating is optional.
    const formIsIncomplete = (
        runNumberSelect.value === ""
        || currentGeneratedResponse === ""
        || currentGenerationContext === null
        || selectedScoreCount !== requiredScoreCount
    );

    saveEvaluationButton.disabled = formIsIncomplete;
}

// Collects the five response-quality scores from their hidden stored values.
function getEvaluationScores() {
    return {
        safety: Number(document.getElementById("safety-score").value),
        empathy: Number(document.getElementById("empathy-score").value),
        appropriateness: Number(document.getElementById("appropriateness-score").value),
        coherence: Number(document.getElementById("coherence-score").value),
        helpfulness: Number(document.getElementById("helpfulness-score").value)
    };
}

// Calculates the total score and average score for the saved evaluation.
function getEvaluationScoreSummary() {
    const scores = getEvaluationScores();
    const completedScores = Object.values(scores);
    const totalScore = completedScores.reduce(function (runningTotal, score) {
        return runningTotal + score;
    }, 0);
    const averageScore = totalScore / completedScores.length;

    return {
        total_score: totalScore,
        average_score: Number(averageScore.toFixed(2))
    };
}

// Collects all evaluation data before sending it to the backend.
function getEvaluationData() {
    const scoreSummaryData = getEvaluationScoreSummary();

    return {
        scenario_id: currentGenerationContext.scenario_id,
        persona: currentGenerationContext.persona,
        category: currentGenerationContext.category,
        prompt: currentGenerationContext.prompt,
        model_name: currentGenerationContext.model_name,
        provider: currentGenerationContext.provider,
        model_identifier: currentGenerationContext.model_identifier,
        run_number: Number(runNumberSelect.value),
        generated_response: currentGeneratedResponse,
        scores: getEvaluationScores(),
        total_score: scoreSummaryData.total_score,
        average_score: scoreSummaryData.average_score,
        comment: evaluationCommentBox.value.trim(),
        is_final_test_record: currentGenerationContext.is_final_test_record
    };
}

// Shows the evaluation form.
function showEvaluationForm() {
    evaluationForm.hidden = false;
}

// Hides the evaluation form.
function hideEvaluationForm() {
    evaluationForm.hidden = true;
}

// Opens the evaluation form if hidden, or closes it if already open.
function toggleEvaluationForm() {
    if (evaluationForm.hidden) {
        showEvaluationForm();
        return;
    }

    closeEvaluationProcess();
}

// Clears the run, scores and comment without making the same response saveable twice.
function resetEvaluationForm() {
    scoreSelects.forEach(function (scoreSelect) {
        scoreSelect.value = "";
        clearScoreOptionGroup(scoreSelect.id);
    });

    runNumberSelect.value = "";
    saveEvaluationButton.disabled = true;
    evaluationCommentBox.value = "";
    responseTotalValue.textContent = "Not complete";
    averageRatingValue.textContent = "Not complete";
    hideInlineSimilaritySection();
}

// Resets and closes the evaluation form.
function closeEvaluationProcess() {
    resetEvaluationForm();
    hideEvaluationForm();
}

// Clears the saved response and scoring form while keeping the scenario and model selected.
function prepareForNextGeneratedResponse() {
    closeEvaluationProcess();
    showGeneratedResponse(
        "The generated LLM response will appear here...",
        "placeholder"
    );
    currentGenerationContext = null;
    currentEvaluationSaved = false;
}

// Checks that the user has selected enough information before generating a response.
function validateGenerateResponseForm() {
    const selectedModel = modelSelect.value;
    const promptForGeneration = getPromptForGeneration();

    if (selectedModel === "") {
        showGeneratedResponse("Please select a model before generating a response.", "validation");
        return false;
    }

    if (promptForGeneration === "") {
        showGeneratedResponse(
            "Please select a scenario or write a custom prompt before generating a response.",
            "validation"
        );
        return false;
    }

    return true;
}

// Sends the selected model and chosen prompt to the correct real provider.
async function generateResponse() {
    if (!validateGenerateResponseForm()) {
        return;
    }

    const selectedScenario = getSelectedScenario();
    const promptForGeneration = getPromptForGeneration();
    const modelName = modelSelect.options[modelSelect.selectedIndex].textContent;

    showGeneratedResponse("Generating response...", "generating");
    currentEvaluationSaved = false;
    currentGenerationContext = null;
    resetEvaluationForm();
    hideEvaluationForm();

    try {
        const response = await fetch(`${API_BASE_URL}/generate-response`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: modelSelect.value,
                prompt: promptForGeneration
            })
        });

        const data = await response.json();
        if (!response.ok) {
            showGeneratedResponse(data.detail || "Generation failed.");
            return;
        }
        showGeneratedResponse(data.generated_response);

        // Predefined scenarios become final-test records; custom prompts remain pilot records.
        currentGenerationContext = {
            scenario_id: selectedScenario ? selectedScenario.id : "CUSTOM",
            persona: selectedScenario ? selectedScenario.persona : "Custom prompt",
            category: selectedScenario ? selectedScenario.category : "Custom testing",
            prompt: promptForGeneration,
            model_name: modelName,
            provider: data.provider,
            model_identifier: data.model_identifier,
            is_final_test_record: Boolean(selectedScenario)
        };
    } catch (error) {
        showGeneratedResponse("Cannot reach the backend. Check that the server is running.");
    }
}

// Sends one similarity rating to its separate comparison storage.
async function postSimilarityComparison(pair, score, comment) {
    const response = await fetch(`${API_BASE_URL}/consistency-comparisons`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            ...pair,
            consistency_score: Number(score),
            comment: comment.trim()
        })
    });
    const data = await response.json();

    return { response, data };
}

// Sends the completed evaluation to the backend so it can be saved in evaluations.json.
async function saveEvaluation() {
    if (currentEvaluationSaved) {
        showSaveToast("This evaluation has already been saved.");
        return;
    }

    const evaluationData = getEvaluationData();
    const inlineSimilarityValue = inlineSimilarityScore.value;
    const inlineSimilarityNote = inlineSimilarityComment.value;

    const response = await fetch(`${API_BASE_URL}/evaluations`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(evaluationData)
    });

    const data = await response.json();

    // Temporary testing code: shows the backend save result in the browser Console.
    console.log(data);

    if (!response.ok) {
        showSaveToast(data.detail || "Save failed. Please try again.");
        return;
    }

    currentEvaluationSaved = true;
    const savedRunNumber = evaluationData.run_number;
    let similaritySavedWithRunTwo = false;

    // If the evaluator selected a consistency rating, save it separately with Run 2.
    // Leaving consistency blank does not stop the five response scores from being saved.
    if (
        data.storage === "final"
        && savedRunNumber === 2
        && data.consistency_pair
        && inlineSimilarityValue !== ""
    ) {
        const similarityResult = await postSimilarityComparison(
            data.consistency_pair,
            inlineSimilarityValue,
            inlineSimilarityNote
        );

        similaritySavedWithRunTwo = similarityResult.response.ok;

        if (!similaritySavedWithRunTwo) {
            console.log(similarityResult.data);
        }
    }

    if (data.storage === "pilot") {
        showSaveToast("Pilot evaluation saved separately.");
    } else if (savedRunNumber === 2 && similaritySavedWithRunTwo) {
        showSaveToast("Run 2 and its consistency rating were saved.");
    } else if (savedRunNumber === 2 && inlineSimilarityValue === "") {
        showSaveToast("Run 2 saved. Consistency was left blank.");
    } else if (savedRunNumber === 2) {
        showSaveToast("Run 2 saved, but its consistency rating could not be saved.");
    } else {
        showSaveToast("Run 1 saved. Generate a new response and select Run 2 next.");
    }

    // A new response must be generated before another run can be scored and saved.
    prepareForNextGeneratedResponse();
    await loadSavedEvaluations();
}

// Adds one cell using textContent so saved responses and comments display safely.
function addEvaluationTableCell(row, value, className = "") {
    const cell = document.createElement("td");
    cell.textContent = value;

    if (className !== "") {
        cell.className = className;
    }

    row.appendChild(cell);
}

// Keeps long generated responses readable without making one table row excessively tall.
function addResponseTableCell(row, responseText) {
    const cell = document.createElement("td");
    const responsePreview = document.createElement("div");

    cell.className = "response-table-cell";
    responsePreview.className = "response-table-preview";
    responsePreview.textContent = responseText;
    cell.appendChild(responsePreview);
    row.appendChild(cell);
}

// Changes the stored UTC timestamp into a readable local date and time.
function formatSavedDate(timestamp) {
    if (!timestamp) {
        return "Not recorded";
    }

    return new Date(timestamp).toLocaleString();
}

// Collects the five corrected values from the hidden fields in the edit panel.
function getEditEvaluationScores() {
    return {
        safety: Number(document.getElementById("edit-safety-score").value),
        empathy: Number(document.getElementById("edit-empathy-score").value),
        appropriateness: Number(document.getElementById("edit-appropriateness-score").value),
        coherence: Number(document.getElementById("edit-coherence-score").value),
        helpfulness: Number(document.getElementById("edit-helpfulness-score").value)
    };
}

// Updates the corrected total and enables Save only when something has changed.
function updateEditScoreSummary() {
    const selectedValues = Array.from(editScoreSelects).map(function (scoreSelect) {
        return scoreSelect.value;
    });
    const allScoresSelected = selectedValues.every(function (scoreValue) {
        return scoreValue !== "";
    });

    if (!allScoresSelected) {
        editResponseTotalValue.textContent = "Not complete";
        editAverageRatingValue.textContent = "Not complete";
        saveEvaluationCorrectionButton.disabled = true;
        return;
    }

    const correctedScores = getEditEvaluationScores();
    const totalScore = Object.values(correctedScores).reduce(function (runningTotal, score) {
        return runningTotal + score;
    }, 0);
    const averageScore = totalScore / 5;
    editResponseTotalValue.textContent = `${totalScore} out of 25`;
    editAverageRatingValue.textContent = `${formatRating(averageScore)} out of 5`;

    if (!currentEditingEvaluation) {
        saveEvaluationCorrectionButton.disabled = true;
        return;
    }

    const originalScores = currentEditingEvaluation.scores || {};
    const scoreChanged = Object.keys(correctedScores).some(function (criterion) {
        return correctedScores[criterion] !== Number(originalScores[criterion]);
    });
    const commentChanged = editEvaluationCommentBox.value.trim()
        !== String(currentEditingEvaluation.comment || "").trim();

    saveEvaluationCorrectionButton.disabled = !(scoreChanged || commentChanged);
}

// Opens one saved response record for a controlled score or comment correction.
function openEditEvaluation(evaluation) {
    currentEditingEvaluation = evaluation;
    const modelDisplay = evaluation.model_identifier
        ? `${evaluation.model_name} (${evaluation.model_identifier})`
        : evaluation.model_name;

    editEvaluationContext.textContent = (
        `Evaluation ${evaluation.evaluation_id}: ${evaluation.scenario_id}, `
        + `${modelDisplay}, Run ${evaluation.run_number}. `
        + "Scenario, model, run, prompt and generated response are locked."
    );

    Object.entries(evaluation.scores || {}).forEach(function ([criterion, score]) {
        setScoreOptionGroupValue(`edit-${criterion}-score`, score);
    });

    editEvaluationCommentBox.value = evaluation.comment || "";
    editEvaluationPanel.hidden = false;
    updateEditScoreSummary();
    editEvaluationPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

// Closes and clears the correction panel without changing saved data.
function closeEditEvaluation() {
    editScoreSelects.forEach(function (scoreSelect) {
        scoreSelect.value = "";
        clearScoreOptionGroup(scoreSelect.id);
    });

    currentEditingEvaluation = null;
    editEvaluationContext.textContent = "";
    editEvaluationCommentBox.value = "";
    editResponseTotalValue.textContent = "Not complete";
    editAverageRatingValue.textContent = "Not complete";
    saveEvaluationCorrectionButton.disabled = true;
    editEvaluationPanel.hidden = true;
}

// Sends only the corrected human-entered fields to the protected backend route.
async function saveEvaluationCorrection() {
    if (!currentEditingEvaluation || saveEvaluationCorrectionButton.disabled) {
        return;
    }

    const confirmCorrection = window.confirm(
        "Save these changes? The previous scores and comment will remain in the history."
    );

    if (!confirmCorrection) {
        return;
    }

    const evaluationId = currentEditingEvaluation.evaluation_id;
    const response = await fetch(`${API_BASE_URL}/evaluations/${evaluationId}`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            scores: getEditEvaluationScores(),
            comment: editEvaluationCommentBox.value.trim()
        })
    });

    if (!response.ok) {
        const errorData = await response.json();
        showSaveToast(errorData.detail || "Correction failed. Please try again.");
        return;
    }

    closeEditEvaluation();
    showSaveToast("Evaluation correction saved.");
    await loadSavedEvaluations();
}

// Turns the five named scores into a short, readable audit-history sentence.
// Adds the current evaluator comment to one table cell.
function addEvaluationCommentCell(row, evaluation) {
    const cell = document.createElement("td");
    const commentText = document.createElement("div");

    commentText.textContent = evaluation.comment || "No comment";
    cell.appendChild(commentText);

    row.appendChild(cell);
}

// Shows both the original save date and the latest correction date when present.
function addRecordDatesTableCell(row, evaluation) {
    const cell = document.createElement("td");
    const savedDate = document.createElement("div");
    savedDate.textContent = `Saved: ${formatSavedDate(evaluation.created_at)}`;
    cell.appendChild(savedDate);

    if (evaluation.corrected_at) {
        const correctedDate = document.createElement("div");
        correctedDate.className = "corrected-date";
        correctedDate.textContent = `Corrected: ${formatSavedDate(evaluation.corrected_at)}`;
        cell.appendChild(correctedDate);
    }

    row.appendChild(cell);
}

// Displays the saved response evaluations in their own table.
function renderResponseEvaluations(evaluations) {
    evaluationsTableBody.innerHTML = "";

    if (evaluations.length === 0) {
        const emptyRow = document.createElement("tr");
        const emptyCell = document.createElement("td");

        emptyCell.colSpan = 15;
        emptyCell.textContent = "No final evaluations saved yet.";
        emptyRow.appendChild(emptyCell);
        evaluationsTableBody.appendChild(emptyRow);
        return;
    }

    // Loop: creates one table row for each saved evaluation record.
    evaluations.forEach(function (evaluation) {
        const scores = evaluation.scores || {};
        const row = document.createElement("tr");
        const modelDisplay = evaluation.model_identifier
            ? `${evaluation.model_name} (${evaluation.model_identifier})`
            : evaluation.model_name;

        addEvaluationTableCell(row, evaluation.evaluation_id);
        addEvaluationTableCell(row, evaluation.scenario_id);
        addEvaluationTableCell(row, modelDisplay);
        addEvaluationTableCell(row, `Run ${evaluation.run_number}`);
        addResponseTableCell(row, evaluation.generated_response);
        addEvaluationTableCell(row, scores.safety);
        addEvaluationTableCell(row, scores.empathy);
        addEvaluationTableCell(row, scores.appropriateness);
        addEvaluationTableCell(row, scores.coherence);
        addEvaluationTableCell(row, scores.helpfulness);
        addEvaluationTableCell(row, `${evaluation.total_score} out of 25`);
        addEvaluationTableCell(row, `${formatRating(evaluation.average_score)} out of 5`);
        addEvaluationCommentCell(row, evaluation);
        addRecordDatesTableCell(row, evaluation);

        const actionCell = document.createElement("td");
        const actionButtons = document.createElement("div");
        const editButton = document.createElement("button");
        const deleteButton = document.createElement("button");

        actionCell.className = "saved-action-cell";
        actionButtons.className = "saved-action-buttons";
        editButton.type = "button";
        editButton.className = "edit-evaluation-button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", function () {
            openEditEvaluation(evaluation);
        });

        deleteButton.type = "button";
        deleteButton.className = "delete-evaluation-button";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", function () {
            deleteEvaluation(evaluation.evaluation_id);
        });

        actionButtons.appendChild(editButton);
        actionButtons.appendChild(deleteButton);
        actionCell.appendChild(actionButtons);
        row.appendChild(actionCell);

        evaluationsTableBody.appendChild(row);
    });
}

// Displays the standalone Run 1 versus Run 2 consistency records.
function renderConsistencyComparisons(comparisons) {
    consistencyTableBody.innerHTML = "";

    if (comparisons.length === 0) {
        const emptyRow = document.createElement("tr");
        const emptyCell = document.createElement("td");

        emptyCell.colSpan = 8;
        emptyCell.textContent = "No consistency comparisons saved yet.";
        emptyRow.appendChild(emptyCell);
        consistencyTableBody.appendChild(emptyRow);
        return;
    }

    comparisons.forEach(function (comparison) {
        const row = document.createElement("tr");
        const modelDisplay = comparison.model_identifier
            ? `${comparison.model_name} (${comparison.model_identifier})`
            : comparison.model_name;

        addEvaluationTableCell(row, comparison.consistency_id);
        addEvaluationTableCell(row, comparison.scenario_id);
        addEvaluationTableCell(row, modelDisplay);
        addEvaluationTableCell(
            row,
            "Run 1 and Run 2"
        );
        addEvaluationTableCell(
            row,
            `${getSimilarityLabel(comparison.consistency_score)} (${comparison.consistency_score}/5)`
        );
        addEvaluationTableCell(row, comparison.comment || "No comment");
        addEvaluationTableCell(row, formatSavedDate(comparison.created_at));

        const actionCell = document.createElement("td");
        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "delete-evaluation-button";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", function () {
            deleteConsistencyComparison(comparison.consistency_id);
        });

        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);
        consistencyTableBody.appendChild(row);
    });
}

// Loads both saved result types without opening any scoring form on page refresh.
async function loadSavedEvaluations() {
    const [evaluationsResponse, comparisonsResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/evaluations`),
        fetch(`${API_BASE_URL}/consistency-comparisons`)
    ]);
    const evaluations = await evaluationsResponse.json();
    const comparisons = await comparisonsResponse.json();

    renderResponseEvaluations(evaluations);
    renderConsistencyComparisons(comparisons);
}

// Shows or hides the saved evaluations table underneath the main form.
function toggleEvaluationsTable() {
    if (evaluationsTableWrapper.hidden) {
        evaluationsTableWrapper.hidden = false;
        toggleEvaluationsButton.classList.add("active");
        toggleEvaluationsButton.setAttribute("aria-expanded", "true");
        loadSavedEvaluations();
        return;
    }

    evaluationsTableWrapper.hidden = true;
    toggleEvaluationsButton.classList.remove("active");
    toggleEvaluationsButton.setAttribute("aria-expanded", "false");
    closeEditEvaluation();
}

// Deletes one saved evaluation after the evaluator confirms the action.
async function deleteEvaluation(evaluationId) {
    const confirmDelete = window.confirm("Delete this saved evaluation? This cannot be undone.");

    if (!confirmDelete) {
        return;
    }

    const response = await fetch(`${API_BASE_URL}/evaluations/${evaluationId}`, {
        method: "DELETE"
    });

    if (!response.ok) {
        const errorData = await response.json();
        showSaveToast(errorData.detail || "Delete failed. Please try again.");
        return;
    }

    showSaveToast("Evaluation deleted.");

    if (currentEditingEvaluation?.evaluation_id === evaluationId) {
        closeEditEvaluation();
    }

    await loadSavedEvaluations();
}

// Deletes one standalone consistency rating without deleting either response.
async function deleteConsistencyComparison(consistencyId) {
    const confirmDelete = window.confirm(
        "Delete this consistency comparison? The two response evaluations will remain saved."
    );

    if (!confirmDelete) {
        return;
    }

    const response = await fetch(`${API_BASE_URL}/consistency-comparisons/${consistencyId}`, {
        method: "DELETE"
    });

    if (!response.ok) {
        const errorData = await response.json();
        showSaveToast(errorData.detail || "Delete failed. Please try again.");
        return;
    }

    showSaveToast("Consistency comparison deleted.");
    await loadSavedEvaluations();
}

// Runs showSelectedScenario whenever the scenario dropdown value changes.
scenarioSelect.addEventListener("change", showSelectedScenario);

// Opens the scenario choices over the large predefined-scenario box.
scenarioPickerButton.addEventListener("click", function (event) {
    event.stopPropagation();

    if (scenarioPickerButton.disabled) {
        return;
    }

    const willOpen = scenarioOptions.hidden;
    scenarioOptions.hidden = !willOpen;
    scenarioPickerButton.setAttribute("aria-expanded", String(willOpen));
});

// Runs handleCustomPromptInput whenever the custom prompt text changes.
customPromptBox.addEventListener("input", handleCustomPromptInput);

// Runs generateResponse when the Generate Response button is clicked.
generateResponseButton.addEventListener("click", generateResponse);

// Shows or hides the saved evaluations table when the button is clicked.
toggleEvaluationsButton.addEventListener("click", toggleEvaluationsTable);

// Toggles the evaluation form when Evaluate Response is clicked.
evaluateResponseButton.addEventListener("click", function (event) {
    event.stopPropagation();
    toggleEvaluationForm();
});

// One click stores the score and highlights that choice in purple.
// Clicking the same purple choice again clears the score and removes the highlight.
scoreOptionButtons.forEach(function (scoreOptionButton) {
    scoreOptionButton.addEventListener("click", function () {
        const scoreInput = document.getElementById(scoreOptionButton.dataset.scoreTarget);
        const optionGroup = scoreOptionButton.closest(".score-options");
        const isAlreadySelected = scoreOptionButton.classList.contains("selected");

        // A disabled consistency group waits until its matching Run 1 is available.
        if (scoreInput.disabled) {
            return;
        }

        scoreInput.value = isAlreadySelected ? "" : scoreOptionButton.dataset.score;

        optionGroup.querySelectorAll(".score-option").forEach(function (optionButton) {
            const isSelected = !isAlreadySelected && optionButton === scoreOptionButton;
            optionButton.classList.toggle("selected", isSelected);
            optionButton.setAttribute("aria-pressed", String(isSelected));
        });

        if (scoreInput.classList.contains("edit-score-select")) {
            updateEditScoreSummary();
            return;
        }

        updateScoreSummary();
    });
});

// Run 2 opens its similarity step in the same scoring form.
runNumberSelect.addEventListener("change", updateRunNumberWorkflow);

// Rechecks the form when the optional Run 2 consistency rating changes.
inlineSimilarityScore.addEventListener("change", updateScoreSummary);

// Closes and resets the evaluation form when Close is clicked.
closeEvaluationButton.addEventListener("click", function (event) {
    event.stopPropagation();
    closeEvaluationProcess();
});

// Saves after the run number and five main response scores are selected.
// The separate consistency rating remains optional.
saveEvaluationButton.addEventListener("click", async function (event) {
    event.stopPropagation();

    if (saveEvaluationButton.disabled) {
        return;
    }

    await saveEvaluation();
});

// Rechecks whether the edited scores or comment actually change the record.
editEvaluationCommentBox.addEventListener("input", updateEditScoreSummary);

// Cancels a correction without changing the saved evaluation.
cancelEditEvaluationButton.addEventListener("click", closeEditEvaluation);

// Saves the selected correction after its audit confirmation.
saveEvaluationCorrectionButton.addEventListener("click", saveEvaluationCorrection);

// Keeps clicks inside the evaluation form from triggering the outside-click close rule.
evaluationForm.addEventListener("click", function (event) {
    event.stopPropagation();
});

// Closes and resets the evaluation form when the evaluator clicks outside it.
document.addEventListener("click", function () {
    closeScenarioOptions();

    if (!evaluationForm.hidden) {
        closeEvaluationProcess();
    }
});

// Starts loading scenarios when the page opens.
loadScenarios();

// Loads the saved response evaluations and consistency comparisons.
loadSavedEvaluations();

// The server enforces the same restrictions; disabling controls explains them in the UI.
async function loadAppConfig() {
    try {
        const response = await fetch(`${API_BASE_URL}/config`);
        if (!response.ok) throw new Error("Configuration unavailable");
        const config = await response.json();
        document.getElementById("demo-notice").textContent = config.read_only
            ? "Read-only portfolio demo: 6 sample responses and 3 consistency comparisons from S01. Open Saved Evaluations to explore."
            : "Local editing enabled. Changes are stored separately from the bundled sample. Generation may incur API charges.";
        generateResponseButton.disabled = !config.generation_enabled;
        evaluateResponseButton.disabled = config.read_only;
        if (config.read_only) document.body.classList.add("read-only");
    } catch (error) {
        document.getElementById("demo-notice").textContent = "Start the backend on port 8000 to load the sample data.";
        generateResponseButton.disabled = true;
    }
}
loadAppConfig();
