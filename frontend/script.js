/**
 * AI Code Analyzer & Learning Assistant - Frontend Logic (Stage 4)
 * Integrates Static Analysis with Safe Program Execution and AI Explanations.
 * Features:
 * - Deterministic Syntax, Quality & Complexity Analysis
 * - Safe Subprocess Program Execution with live Output Console
 * - Interactive 'Why?' Concept Explanations with progressive hints
 * - 'Show AI Fix' with 1-click 'Apply to Editor'
 */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const codeInput = document.getElementById('code-input');
    const lineCountEl = document.getElementById('line-count');
    const charCountEl = document.getElementById('char-count');
    const btnRun = document.getElementById('btn-run');
    const btnAnalyze = document.getElementById('btn-analyze');
    const btnLoadSample = document.getElementById('btn-load-sample');
    const btnClearCode = document.getElementById('btn-clear-code');
    const btnUploadFile = document.getElementById('btn-upload-file');
    const fileUploadInput = document.getElementById('file-upload-input');
    const btnExportReport = document.getElementById('btn-export-report');
    const fileNameEl = document.querySelector('.file-name');
    const editorWrapper = document.querySelector('.editor-wrapper');
    const languageSelect = document.getElementById('language-select');
    const modeSelect = document.getElementById('mode-select');
    const resultsBadge = document.getElementById('results-badge');
    const placeholderState = document.getElementById('placeholder-state');
    const resultsOutput = document.getElementById('results-output');
    const backendStatusText = document.getElementById('backend-status-text');
    const tabBtnEditor = document.getElementById('tab-btn-editor');
    const tabBtnResults = document.getElementById('tab-btn-results');
    const editorPanel = document.querySelector('.editor-panel');
    const resultsPanel = document.querySelector('.results-panel');

    // Automatically resolve backend host:
    // - On PC: http://localhost:8000 or http://127.0.0.1:8000
    // - On Phone via Wi-Fi: automatically connects to host IP e.g. http://10.89.211.108:8000
    const isFileProtocol = window.location.protocol === 'file:';
    const currentHost = (isFileProtocol || !window.location.hostname) ? '127.0.0.1' : window.location.hostname;
    const API_BASE_URL = `http://${currentHost}:8000`;

    // Sample Python program for testing (from SRS Section 24)
    const samplePythonCode = `# Sample Python code for testing (nested loops O(n²))
numbers = [1, 2, 3, 4, 5]

for i in range(len(numbers)):
    for j in range(len(numbers)):
        if numbers[i] == numbers[j]:
            print(numbers[i])
`;

    // State cache
    let currentAnalysisData = null;
    let currentRawCode = '';
    const defaultAnalyzeBtnHtml = btnAnalyze ? btnAnalyze.innerHTML : '';
    const defaultRunBtnHtml = btnRun ? btnRun.innerHTML : '';

    /**
     * Update line and character counters
     */
    function updateCounters() {
        const text = codeInput.value;
        const charCount = text.length;
        const lineCount = text === '' ? 0 : text.split('\n').length;

        lineCountEl.textContent = `Lines: ${lineCount}`;
        charCountEl.textContent = `Chars: ${charCount}`;
    }

    /**
     * Enable Tab key to insert 4 spaces inside the code textarea
     */
    codeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
            e.preventDefault();
            const start = codeInput.selectionStart;
            const end = codeInput.selectionEnd;

            codeInput.value = codeInput.value.substring(0, start) + '    ' + codeInput.value.substring(end);
            codeInput.selectionStart = codeInput.selectionEnd = start + 4;
            updateCounters();
        }
    });

    /**
     * Listen for typing and pasting to update counters in real-time
     */
    codeInput.addEventListener('input', updateCounters);

    /**
     * Load sample code button click
     */
    btnLoadSample.addEventListener('click', () => {
        codeInput.value = samplePythonCode;
        updateCounters();
        codeInput.focus();
    });

    /**
     * Clear code button click
     */
    btnClearCode.addEventListener('click', () => {
        codeInput.value = '';
        currentAnalysisData = null;
        currentRawCode = '';
        if (btnExportReport) btnExportReport.style.display = 'none';
        if (fileNameEl) fileNameEl.textContent = 'solution.py';
        updateCounters();
        placeholderState.style.display = 'flex';
        resultsOutput.style.display = 'none';
        resultsOutput.innerHTML = '';
        resultsBadge.textContent = 'Awaiting Code';
        resultsBadge.style.color = 'var(--text-muted)';
        switchMobileTab('editor');
        codeInput.focus();
    });

    /**
     * Mobile Tab Switcher (Editor vs Results on smartphones)
     */
    function switchMobileTab(target) {
        if (window.innerWidth > 768) {
            if (editorPanel) editorPanel.style.display = 'flex';
            if (resultsPanel) resultsPanel.style.display = 'flex';
            return;
        }

        if (target === 'editor') {
            if (editorPanel) editorPanel.style.display = 'flex';
            if (resultsPanel) resultsPanel.style.display = 'none';
            if (tabBtnEditor) tabBtnEditor.classList.add('active');
            if (tabBtnResults) tabBtnResults.classList.remove('active');
        } else {
            if (editorPanel) editorPanel.style.display = 'none';
            if (resultsPanel) resultsPanel.style.display = 'flex';
            if (tabBtnResults) tabBtnResults.classList.add('active');
            if (tabBtnEditor) tabBtnEditor.classList.remove('active');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    if (tabBtnEditor) {
        tabBtnEditor.addEventListener('click', () => switchMobileTab('editor'));
    }
    if (tabBtnResults) {
        tabBtnResults.addEventListener('click', () => switchMobileTab('results'));
    }

    window.addEventListener('resize', () => {
        if (window.innerWidth > 768) {
            if (editorPanel) editorPanel.style.display = 'flex';
            if (resultsPanel) resultsPanel.style.display = 'flex';
        } else {
            if (tabBtnResults && tabBtnResults.classList.contains('active')) {
                switchMobileTab('results');
            } else {
                switchMobileTab('editor');
            }
        }
    });

    /**
     * File Upload & Drag-and-Drop Handler (.py files) (SRS Section 8.1)
     */
    function loadUserFile(file) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            codeInput.value = event.target.result;
            if (fileNameEl) {
                fileNameEl.textContent = file.name;
            }
            updateCounters();
            codeInput.focus();
        };
        reader.readAsText(file);
    }

    if (btnUploadFile && fileUploadInput) {
        btnUploadFile.addEventListener('click', () => {
            fileUploadInput.click();
        });

        fileUploadInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                loadUserFile(file);
                fileUploadInput.value = ''; // reset for repeated uploads
            }
        });
    }

    // Drag-and-drop support over code editor
    if (editorWrapper) {
        ['dragenter', 'dragover'].forEach((name) => {
            editorWrapper.addEventListener(name, (e) => {
                e.preventDefault();
                e.stopPropagation();
                editorWrapper.classList.add('drag-over');
            }, false);
        });

        ['dragleave', 'drop'].forEach((name) => {
            editorWrapper.addEventListener(name, (e) => {
                e.preventDefault();
                e.stopPropagation();
                editorWrapper.classList.remove('drag-over');
            }, false);
        });

        editorWrapper.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            if (dt && dt.files && dt.files.length > 0) {
                loadUserFile(dt.files[0]);
            }
        }, false);
    }

    /**
     * Helper to safely escape HTML entities to prevent XSS
     */
    function escapeHtml(text) {
        if (!text) return '';
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return String(text).replace(/[&<>"']/g, (m) => map[m]);
    }

    /**
     * Set button loading states
     */
    function setAnalyzeLoading(isLoading) {
        if (!btnAnalyze) return;
        if (isLoading) {
            btnAnalyze.disabled = true;
            if (btnRun) btnRun.disabled = true;
            btnAnalyze.innerHTML = `
                <span class="loading-spinner"></span>
                <span>Analyzing...</span>
            `;
            resultsBadge.textContent = 'Analyzing...';
            resultsBadge.style.color = 'var(--text-accent)';
        } else {
            btnAnalyze.disabled = false;
            if (btnRun) btnRun.disabled = false;
            btnAnalyze.innerHTML = defaultAnalyzeBtnHtml;
        }
    }

    function setRunLoading(isLoading) {
        if (!btnRun) return;
        if (isLoading) {
            btnRun.disabled = true;
            if (btnAnalyze) btnAnalyze.disabled = true;
            btnRun.innerHTML = `
                <span class="loading-spinner"></span>
                <span>Running...</span>
            `;
            resultsBadge.textContent = 'Executing...';
            resultsBadge.style.color = 'var(--text-accent)';
        } else {
            btnRun.disabled = false;
            if (btnAnalyze) btnAnalyze.disabled = false;
            btnRun.innerHTML = defaultRunBtnHtml;
        }
    }

    /**
     * Display a clean alert/notification card for unsupported languages
     */
    function showUnsupportedLanguage(lang) {
        placeholderState.style.display = 'none';
        resultsOutput.style.display = 'block';
        resultsBadge.textContent = 'Unsupported Language';
        resultsBadge.style.color = 'var(--warning-amber)';

        resultsOutput.innerHTML = `
            <div class="result-card result-card-warning">
                <div class="result-card-header">
                    <span class="result-card-icon">⚠️</span>
                    <div>
                        <h3 class="result-card-title">Language Not Supported Yet</h3>
                        <p class="result-card-subtitle">Currently supporting <strong>Python (.py)</strong> analysis and execution.</p>
                    </div>
                </div>
                <div class="result-card-body">
                    <p>You selected <strong>${escapeHtml(lang.toUpperCase())}</strong>. Please switch back to <strong>Python (.py)</strong> to analyze or run your code.</p>
                </div>
            </div>
        `;
    }

    /**
     * Display a clean notification when code is empty
     */
    function showEmptyInputMessage() {
        placeholderState.style.display = 'none';
        resultsOutput.style.display = 'block';
        resultsBadge.textContent = 'Empty Code';
        resultsBadge.style.color = 'var(--warning-amber)';

        resultsOutput.innerHTML = `
            <div class="result-card result-card-warning">
                <div class="result-card-header">
                    <span class="result-card-icon">✏️</span>
                    <div>
                        <h3 class="result-card-title">No Code Entered</h3>
                        <p class="result-card-subtitle">Please write or paste your Python code before analyzing or running.</p>
                    </div>
                </div>
                <div class="result-card-body">
                    <p>The code editor is currently empty. Write your own code or click <strong>Load Sample Code</strong> to try a sample snippet.</p>
                </div>
            </div>
        `;
    }

    /**
     * Generate HTML snippet for the Program Output Section
     */
    function buildExecutionOutputHtml(exec) {
        if (!exec) return '';

        const isSuccess = exec.status === 'success';
        const isTimeout = exec.status === 'timeout';
        const isRuntimeError = exec.status === 'runtime_error';

        let badgeClass = 'badge-pill-success';
        let badgeText = `Exit: 0 (${exec.execution_time_ms} ms)`;
        if (isRuntimeError) {
            badgeClass = 'badge-pill-danger';
            badgeText = `Exit Code: ${exec.exit_code} (Error)`;
        } else if (isTimeout) {
            badgeClass = 'badge-pill-warning';
            badgeText = 'Timed Out (>3s)';
        }

        let outputContent = '';
        let preClass = 'terminal-console-pre';
        if (isSuccess) {
            if (exec.stdout && exec.stdout.trim()) {
                outputContent = escapeHtml(exec.stdout);
            } else {
                outputContent = '(Program executed successfully with no print output)';
                preClass += ' is-empty';
            }
        } else if (isRuntimeError) {
            preClass += ' has-error';
            const errorText = (exec.stderr || exec.stdout || 'Runtime error occurred.').trim();
            outputContent = escapeHtml(errorText);
        } else if (isTimeout) {
            preClass += ' has-error';
            outputContent = escapeHtml(exec.stderr || 'Execution exceeded 3.0s time limit.');
        }

        return `
            <div class="result-card result-card-console">
                <div class="result-card-header">
                    <span class="result-card-icon">💻</span>
                    <div style="flex: 1;">
                        <div class="result-title-row">
                            <h3 class="result-card-title">Program Output (stdout)</h3>
                            <div class="issue-badges-row">
                                <span class="badge-pill ${badgeClass}">${badgeText}</span>
                                <span class="location-badge">Isolated Python Sandbox</span>
                            </div>
                        </div>
                        <p class="result-card-subtitle">Live output generated by executing your code safely in an isolated process.</p>
                    </div>
                </div>
                <div class="result-card-body">
                    <div class="terminal-console-box">
                        <div class="terminal-console-header">
                            <span class="terminal-dot red"></span>
                            <span class="terminal-dot yellow"></span>
                            <span class="terminal-dot green"></span>
                            <span class="terminal-title">python solution.py &mdash; output</span>
                        </div>
                        <pre class="${preClass}"><code>${outputContent}</code></pre>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * Display comprehensive analysis results from the backend
     */
    function displayAnalysisResults(data, rawCode) {
        currentAnalysisData = data;
        currentRawCode = rawCode;

        placeholderState.style.display = 'none';
        resultsOutput.style.display = 'flex';
        if (btnExportReport) btnExportReport.style.display = 'inline-flex';

        const linesCount = rawCode.split('\n').length;
        const charCount = rawCode.length;
        const isStudentMode = modeSelect.value === 'student';

        // Case 1: Syntax Error
        if (data.syntax && !data.syntax.is_valid) {
            resultsBadge.textContent = 'Syntax Error';
            resultsBadge.style.color = 'var(--danger-rose)';

            const err = data.syntax;
            const lineText = err.line ? `Line ${err.line}` : 'Unknown line';
            const colText = err.column ? `, Column ${err.column}` : '';
            const errorClass = err.error_type || 'SyntaxError';

            let snippetHtml = '';
            if (err.details) {
                let pointer = '';
                if (err.column && err.column > 0) {
                    pointer = '\n' + ' '.repeat(Math.max(0, err.column - 1)) + '^';
                }
                snippetHtml = `
                    <div class="code-error-box">
                        <div class="code-error-header">Offending Code:</div>
                        <pre class="code-error-pre"><code>${escapeHtml(err.details)}${pointer ? `<span class="code-error-pointer">${pointer}</span>` : ''}</code></pre>
                    </div>
                `;
            }

            resultsOutput.innerHTML = `
                <div class="result-card result-card-error">
                    <div class="result-card-header">
                        <span class="result-card-icon">❌</span>
                        <div>
                            <div class="result-title-row">
                                <h3 class="result-card-title">${escapeHtml(errorClass)} Detected</h3>
                                <span class="location-badge">${lineText}${colText}</span>
                            </div>
                            <p class="result-card-subtitle">The Python parser encountered an issue while parsing this code.</p>
                        </div>
                    </div>
                    <div class="result-card-body">
                        <div class="error-message-box">
                            <strong>Error Details:</strong> ${escapeHtml(err.message)}
                        </div>
                        ${snippetHtml}
                        <div class="error-help-hint">
                            <strong>How to fix:</strong> Check line ${err.line || 'specified'} for missing colons (<code>:</code>), unmatched quotes, or unclosed parentheses <code>()</code>.
                        </div>
                    </div>
                </div>
            `;
            return;
        }

        // Case 2: Syntax is Valid -> Render Full Report
        const totalIssues = (data.issues && data.issues.length) || 0;
        const warningsCount = data.summary ? data.summary.warnings_count : 0;

        if (totalIssues === 0) {
            resultsBadge.textContent = 'Clean Code';
            resultsBadge.style.color = 'var(--success-green)';
        } else if (warningsCount > 0) {
            resultsBadge.textContent = `${warningsCount} Warning${warningsCount > 1 ? 's' : ''}`;
            resultsBadge.style.color = 'var(--warning-amber)';
        } else {
            resultsBadge.textContent = `${totalIssues} Suggestion${totalIssues > 1 ? 's' : ''}`;
            resultsBadge.style.color = 'var(--text-accent)';
        }

        let html = '';

        // Section A: Syntax Banner
        html += `
            <div class="result-card result-card-success">
                <div class="result-card-header">
                    <span class="result-card-icon">✅</span>
                    <div>
                        <div class="result-title-row">
                            <h3 class="result-card-title">Python Syntax Valid</h3>
                            <span class="badge-pill badge-pill-success">AST Verified</span>
                        </div>
                        <p class="result-card-subtitle">${escapeHtml(data.syntax.message)}</p>
                    </div>
                </div>
                <div class="result-meta-grid">
                    <div class="meta-item">
                        <span class="meta-label">Lines Analyzed:</span>
                        <span class="meta-val">${linesCount}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">Characters:</span>
                        <span class="meta-val">${charCount}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">Selected Mode:</span>
                        <span class="meta-val">${isStudentMode ? 'Student (Hints)' : 'Developer (Technical)'}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">Static Issues:</span>
                        <span class="meta-val" style="color: ${totalIssues > 0 ? 'var(--warning-amber)' : 'var(--success-green)'}">${totalIssues}</span>
                    </div>
                </div>
            </div>
        `;

        // Section B: Program Execution Output Section (When code runs successfully)
        if (data.execution) {
            html += buildExecutionOutputHtml(data.execution);
        }

        // Section C: Algorithmic Complexity Card
        if (data.complexity) {
            const comp = data.complexity;
            const isHighComplexity = comp.max_loop_depth >= 2 || comp.has_recursion;
            const complexityBadgeColor = isHighComplexity ? 'badge-pill-warning' : 'badge-pill-success';

            html += `
                <div class="result-card ${isHighComplexity ? 'result-card-warning' : ''}">
                    <div class="result-card-header">
                        <span class="result-card-icon">⏱️</span>
                        <div>
                            <div class="result-title-row">
                                <h3 class="result-card-title">Complexity Estimation</h3>
                                <span class="badge-pill ${complexityBadgeColor}">Time: ${escapeHtml(comp.estimated_time)}</span>
                            </div>
                            <p class="result-card-subtitle">${escapeHtml(comp.summary)}</p>
                        </div>
                    </div>
                    <div class="result-card-body">
                        <div class="result-meta-grid">
                            <div class="meta-item">
                                <span class="meta-label">Max Nesting Depth:</span>
                                <span class="meta-val">${comp.max_loop_depth}</span>
                            </div>
                            <div class="meta-item">
                                <span class="meta-label">Total Loop Statements:</span>
                                <span class="meta-val">${comp.total_loops}</span>
                            </div>
                            <div class="meta-item">
                                <span class="meta-label">Recursion Detected:</span>
                                <span class="meta-val">${comp.has_recursion ? 'Yes' : 'None'}</span>
                            </div>
                        </div>

                        ${isStudentMode ? `
                            <div class="student-hint-callout">
                                <div class="hint-header">💡 Student Learning Hint:</div>
                                <p>${escapeHtml(comp.student_hint)}</p>
                            </div>
                        ` : `
                            <div class="dev-note-callout">
                                <div class="hint-header">🛠️ Developer Architecture Note:</div>
                                <p>${escapeHtml(comp.developer_note)}</p>
                            </div>
                        `}
                    </div>
                </div>
            `;
        }

        // Section D: Static Quality Issues & Interactive AI Action Cards
        if (data.issues && data.issues.length > 0) {
            html += `
                <div class="issues-container">
                    <div class="section-divider-title">
                        <span>Static Quality &amp; Bug Warnings (${data.issues.length})</span>
                    </div>
            `;

            data.issues.forEach((issue, index) => {
                let badgeClass = 'badge-pill-warning';
                let icon = '⚠️';
                if (issue.severity === 'security') {
                    badgeClass = 'badge-pill-danger';
                    icon = '🛡️';
                } else if (issue.severity === 'suggestion') {
                    badgeClass = 'badge-pill-info';
                    icon = '💡';
                }

                const lineTag = issue.line ? `Line ${issue.line}` : '';

                html += `
                    <div class="result-card issue-card ${issue.severity === 'security' ? 'result-card-error' : (issue.severity === 'warning' ? 'result-card-warning' : '')}" id="issue-card-${index}">
                        <div class="result-card-header">
                            <span class="result-card-icon">${icon}</span>
                            <div style="flex: 1;">
                                <div class="result-title-row">
                                    <h3 class="result-card-title">${escapeHtml(issue.title)}</h3>
                                    <div class="issue-badges-row">
                                        <span class="badge-pill ${badgeClass}">${escapeHtml(issue.severity.toUpperCase())}</span>
                                        ${lineTag ? `<span class="location-badge">${lineTag}</span>` : ''}
                                    </div>
                                </div>
                                <p class="result-card-subtitle" style="margin-top: 0.35rem; color: var(--text-primary); font-size: 0.88rem;">${escapeHtml(issue.message)}</p>
                            </div>
                        </div>
                        <div class="result-card-body">
                            <div class="issue-actions-toolbar">
                                <button type="button" class="btn-action-small btn-why" data-index="${index}">
                                    <span>🧠</span>
                                    <span>Why? (Explain Concept)</span>
                                </button>
                                <button type="button" class="btn-action-small btn-suggest" data-index="${index}">
                                    <span>✨</span>
                                    <span>Show AI Fix</span>
                                </button>
                            </div>

                            <div class="ai-interactive-panel" id="ai-panel-${index}" style="display: none;"></div>
                        </div>
                    </div>
                `;
            });

            html += `</div>`;
        } else {
            html += `
                <div class="clean-code-banner">
                    <span>✨</span>
                    <span>No static anti-patterns, dangerous calls, or code smells detected! Code is clean.</span>
                </div>
            `;
        }

        resultsOutput.innerHTML = html;
        attachInteractiveListeners();
    }

    /**
     * Attach click handlers for AI Explanation and Suggestion buttons
     */
    function attachInteractiveListeners() {
        document.querySelectorAll('.btn-why').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const index = parseInt(btn.getAttribute('data-index'), 10);
                const issue = currentAnalysisData.issues[index];
                const panel = document.getElementById(`ai-panel-${index}`);

                if (panel.style.display === 'block' && panel.getAttribute('data-active') === 'why') {
                    panel.style.display = 'none';
                    panel.removeAttribute('data-active');
                    return;
                }

                panel.style.display = 'block';
                panel.setAttribute('data-active', 'why');
                panel.innerHTML = `
                    <div class="ai-loading-box">
                        <span class="loading-spinner"></span>
                        <span>Preparing concept explanation &amp; hints...</span>
                    </div>
                `;

                try {
                    const response = await fetch(`${API_BASE_URL}/explain`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            code: currentRawCode,
                            issue: issue,
                            mode: modeSelect.value
                        })
                    });

                    if (!response.ok) throw new Error('Failed to generate explanation');
                    const data = await response.json();
                    renderExplanation(panel, data.result);

                } catch (err) {
                    panel.innerHTML = `<div class="error-message-box">⚠️ Could not load explanation: ${escapeHtml(err.message)}</div>`;
                }
            });
        });

        document.querySelectorAll('.btn-suggest').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const index = parseInt(btn.getAttribute('data-index'), 10);
                const issue = currentAnalysisData.issues[index];
                const panel = document.getElementById(`ai-panel-${index}`);

                if (panel.style.display === 'block' && panel.getAttribute('data-active') === 'suggest') {
                    panel.style.display = 'none';
                    panel.removeAttribute('data-active');
                    return;
                }

                panel.style.display = 'block';
                panel.setAttribute('data-active', 'suggest');
                panel.innerHTML = `
                    <div class="ai-loading-box">
                        <span class="loading-spinner"></span>
                        <span>Generating optimized solution...</span>
                    </div>
                `;

                try {
                    const response = await fetch(`${API_BASE_URL}/suggest`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            code: currentRawCode,
                            issue: issue
                        })
                    });

                    if (!response.ok) throw new Error('Failed to generate improvement');
                    const data = await response.json();
                    renderSuggestion(panel, data.result);

                } catch (err) {
                    panel.innerHTML = `<div class="error-message-box">⚠️ Could not load suggestion: ${escapeHtml(err.message)}</div>`;
                }
            });
        });
    }

    /**
     * Renders educational concept explanation with progressive student hints
     */
    function renderExplanation(panel, result) {
        let hintsHtml = '';
        if (result.hints && result.hints.length > 0) {
            hintsHtml = `
                <div class="hints-accordion">
                    <div class="hints-accordion-header">
                        <strong>💡 Progressive Learning Hints (Reveal step-by-step):</strong>
                    </div>
                    <div class="hints-list">
                        ${result.hints.map((hint, i) => `
                            <div class="hint-step" id="hint-step-${i}">
                                <div class="hint-step-number">Hint ${i + 1}</div>
                                <div class="hint-step-content">${escapeHtml(hint)}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        panel.innerHTML = `
            <div class="ai-explanation-container">
                <div class="ai-badge-header">
                    <span class="badge-pill badge-pill-info">Concept: ${escapeHtml(result.concept)}</span>
                    <span style="font-size: 0.72rem; color: var(--text-muted);">${result.source === 'live_ai' ? '🤖 Live AI' : '📚 Learning Knowledge Engine'}</span>
                </div>
                <p class="ai-explanation-text">${escapeHtml(result.explanation)}</p>
                ${hintsHtml}
            </div>
        `;
    }

    /**
     * Renders improved code replacement with 1-click 'Apply to Editor'
     */
    function renderSuggestion(panel, result) {
        panel.innerHTML = `
            <div class="ai-suggestion-container">
                <div class="ai-badge-header">
                    <span class="badge-pill badge-pill-success">✨ Suggested Improvement</span>
                    <span class="badge-pill badge-pill-warning">${escapeHtml(result.complexity_comparison || 'Optimized')}</span>
                </div>
                <p style="font-size: 0.85rem; color: var(--text-secondary); margin: 0.4rem 0;">${escapeHtml(result.explanation)}</p>
                
                <div class="code-preview-block">
                    <div class="code-preview-header">
                        <span>Python Code</span>
                        <div class="code-preview-actions">
                            <button type="button" class="btn-copy" id="btn-copy-fix">Copy</button>
                            <button type="button" class="btn-apply" id="btn-apply-fix">Apply to Editor</button>
                        </div>
                    </div>
                    <pre class="code-preview-pre"><code>${escapeHtml(result.improved_code)}</code></pre>
                </div>
            </div>
        `;

        panel.querySelector('#btn-copy-fix').addEventListener('click', (e) => {
            navigator.clipboard.writeText(result.improved_code);
            e.target.textContent = 'Copied!';
            setTimeout(() => { e.target.textContent = 'Copy'; }, 2000);
        });

        panel.querySelector('#btn-apply-fix').addEventListener('click', () => {
            codeInput.value = result.improved_code;
            updateCounters();
            btnAnalyze.click();
        });
    }

    /**
     * Display clear error card when backend server is unreachable
     */
    function displayConnectionError(error) {
        placeholderState.style.display = 'none';
        resultsOutput.style.display = 'block';
        resultsBadge.textContent = 'Backend Offline';
        resultsBadge.style.color = 'var(--danger-rose)';

        resultsOutput.innerHTML = `
            <div class="result-card result-card-error">
                <div class="result-card-header">
                    <span class="result-card-icon">🔌</span>
                    <div>
                        <h3 class="result-card-title">Backend Connection Failed</h3>
                        <p class="result-card-subtitle">Unable to reach <code>${API_BASE_URL}</code></p>
                    </div>
                </div>
                <div class="result-card-body">
                    <p style="margin-bottom: 0.75rem;">
                        The frontend attempted to send your code to the Python backend at <code>${API_BASE_URL}</code>, but the server did not respond.
                    </p>
                    <div style="background: rgba(0,0,0,0.3); border-radius: var(--radius-sm); padding: 0.75rem 1rem; font-family: var(--font-code); font-size: 0.82rem; color: #fca5a5; margin-bottom: 0.75rem;">
                        ${escapeHtml(error.message || 'Failed to fetch. Network request refused.')}
                    </div>
                    <div style="font-size: 0.85rem; color: var(--text-secondary); line-height: 1.6;">
                        <strong>How to start the backend:</strong>
                        <ol style="margin-left: 1.25rem; margin-top: 0.25rem;">
                            <li>Open a terminal in your project root.</li>
                            <li>Run: <code>.\\.venv\\Scripts\\uvicorn backend.main:app --reload --port 8000</code></li>
                            <li>Once the backend starts, click <strong>Analyze Code</strong> or <strong>Run Code</strong> again.</li>
                        </ol>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * RUN CODE BUTTON HANDLER
     * Executes the code immediately in the isolated child process sandbox and displays output!
     */
    if (btnRun) {
        btnRun.addEventListener('click', async () => {
            const selectedLang = languageSelect.value;
            const rawCode = codeInput.value;

            if (selectedLang !== 'python') {
                showUnsupportedLanguage(selectedLang);
                return;
            }

            if (!rawCode.trim()) {
                showEmptyInputMessage();
                codeInput.focus();
                return;
            }

            setRunLoading(true);
            switchMobileTab('results');

            placeholderState.style.display = 'none';
            resultsOutput.style.display = 'flex';
            resultsOutput.innerHTML = `
                <div class="loading-container">
                    <div class="loading-spinner-large"></div>
                    <p>Executing Python code in isolated sandbox...</p>
                    <span style="font-size: 0.78rem; color: var(--text-muted);">Process isolation &bull; 3.0s runtime timeout</span>
                </div>
            `;

            try {
                const response = await fetch(`${API_BASE_URL}/run`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        code: rawCode,
                        language: selectedLang
                    })
                });

                if (!response.ok) {
                    throw new Error(`Server returned HTTP ${response.status}`);
                }

                const data = await response.json();

                // If syntax error prevented execution
                if (data.status === 'syntax_error') {
                    displayAnalysisResults({
                        syntax: data.syntax,
                        issues: [],
                        complexity: null,
                        summary: { has_errors: true }
                    }, rawCode);
                    return;
                }

                // Code executed!
                const isSuccess = data.execution && data.execution.status === 'success';
                resultsBadge.textContent = isSuccess ? 'Output Ready' : 'Execution Error';
                resultsBadge.style.color = isSuccess ? 'var(--success-green)' : 'var(--danger-rose)';

                resultsOutput.innerHTML = `
                    <div class="result-card result-card-success" style="padding: 0.85rem 1.25rem;">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-weight: 600; color: var(--text-primary); font-size: 0.95rem;">
                                ${isSuccess ? '✅ Program Executed Successfully' : '⚠️ Execution Terminated with Errors'}
                            </span>
                            <span class="badge-pill ${isSuccess ? 'badge-pill-success' : 'badge-pill-danger'}">
                                ${data.execution ? `${data.execution.execution_time_ms} ms` : ''}
                            </span>
                        </div>
                    </div>
                    ${buildExecutionOutputHtml(data.execution)}
                `;

            } catch (error) {
                console.error('Run code request failed:', error);
                displayConnectionError(error);
            } finally {
                setRunLoading(false);
            }
        });
    }

    /**
     * ANALYZE CODE BUTTON HANDLER
     * Analyzes syntax, quality, complexity AND executes code to show live output!
     */
    if (btnAnalyze) {
        btnAnalyze.addEventListener('click', async () => {
            const selectedLang = languageSelect.value;
            const selectedMode = modeSelect.value;
            const rawCode = codeInput.value;

            if (selectedLang !== 'python') {
                showUnsupportedLanguage(selectedLang);
                return;
            }

            if (!rawCode.trim()) {
                showEmptyInputMessage();
                codeInput.focus();
                return;
            }

            setAnalyzeLoading(true);
            switchMobileTab('results');

            placeholderState.style.display = 'none';
            resultsOutput.style.display = 'flex';
            resultsOutput.innerHTML = `
                <div class="loading-container">
                    <div class="loading-spinner-large"></div>
                    <p>Analyzing AST &amp; executing in isolated sandbox...</p>
                    <span style="font-size: 0.78rem; color: var(--text-muted);">Syntax check &bull; Complexity &bull; Output capture</span>
                </div>
            `;

            try {
                const response = await fetch(`${API_BASE_URL}/analyze`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        code: rawCode,
                        language: selectedLang,
                        mode: selectedMode
                    })
                });

                if (!response.ok) {
                    throw new Error(`Server returned status HTTP ${response.status} (${response.statusText})`);
                }

                const data = await response.json();
                displayAnalysisResults(data, rawCode);

            } catch (error) {
                console.error('Analysis request failed:', error);
                displayConnectionError(error);
            } finally {
                setAnalyzeLoading(false);
            }
        });
    }

    /**
     * Re-run display when user switches Mode between Student and Developer
     */
    modeSelect.addEventListener('change', () => {
        if (resultsOutput.style.display === 'flex' && codeInput.value.trim()) {
            btnAnalyze.click();
        }
    });

    /**
     * Check if the local FastAPI backend is active and reachable
     */
    async function checkBackendConnection() {
        try {
            const response = await fetch(`${API_BASE_URL}/health`);
            if (response.ok) {
                const data = await response.json();
                if (data.status === 'healthy') {
                    backendStatusText.textContent = 'Backend Connected';
                    const dot = document.querySelector('.status-dot');
                    if (dot) {
                        dot.style.backgroundColor = 'var(--success-green)';
                        dot.style.boxShadow = '0 0 8px var(--success-green)';
                    }
                }
            } else {
                backendStatusText.textContent = 'Backend Offline';
            }
        } catch (error) {
            backendStatusText.textContent = 'Backend Offline (Run uvicorn)';
            const dot = document.querySelector('.status-dot');
            if (dot) {
                dot.style.backgroundColor = 'var(--danger-rose)';
                dot.style.boxShadow = '0 0 8px var(--danger-rose)';
            }
        }
    }

    /**
     * Generate structured Markdown Report of the Analysis (SRS Section 8.8)
     */
    function generateMarkdownReport(data, rawCode) {
        const timestamp = new Date().toLocaleString();
        const linesCount = rawCode.split('\n').length;
        const charCount = rawCode.length;
        const modeText = modeSelect.options[modeSelect.selectedIndex].text;
        const activeFileName = fileNameEl ? fileNameEl.textContent : 'solution.py';

        let md = `# Code Analysis & Learning Report\n\n`;
        md += `- **File Analyzed:** \`${activeFileName}\`\n`;
        md += `- **Generated On:** ${timestamp}\n`;
        md += `- **Language:** Python 3\n`;
        md += `- **Analysis Mode:** ${modeText}\n`;
        md += `- **Code Volume:** ${linesCount} lines (${charCount} characters)\n\n`;
        md += `---\n\n`;

        // 1. Syntax
        md += `## 1. Syntax Verification\n\n`;
        if (data.syntax && data.syntax.is_valid) {
            md += `✅ **Status:** Valid Syntax\n`;
            md += `> ${data.syntax.message}\n\n`;
        } else if (data.syntax) {
            md += `❌ **Status:** Syntax Error Detected\n`;
            md += `- **Error Type:** ${data.syntax.error_type || 'SyntaxError'}\n`;
            md += `- **Location:** Line ${data.syntax.line || '?'}, Column ${data.syntax.column || '?'}\n`;
            md += `- **Message:** ${data.syntax.message}\n`;
            if (data.syntax.details) {
                md += `\n\`\`\`python\n${data.syntax.details}\n\`\`\`\n\n`;
            }
        }

        // 2. Execution Output
        if (data.execution) {
            md += `## 2. Program Execution Output\n\n`;
            md += `- **Exit Code:** ${data.execution.exit_code}\n`;
            md += `- **Execution Time:** ${data.execution.execution_time_ms} ms\n`;
            md += `- **Sandbox Status:** ${data.execution.status.toUpperCase()}\n\n`;
            md += `\`\`\`text\n`;
            if (data.execution.stdout) {
                md += data.execution.stdout;
            } else if (data.execution.stderr) {
                md += data.execution.stderr;
            } else {
                md += `(Program executed successfully with no print output)\n`;
            }
            md += `\`\`\`\n\n`;
        }

        // 3. Complexity
        if (data.complexity) {
            md += `## 3. Algorithmic Complexity\n\n`;
            md += `- **Estimated Time:** **${data.complexity.estimated_time}**\n`;
            md += `- **Max Loop Nesting Depth:** ${data.complexity.max_loop_depth}\n`;
            md += `- **Total Loops:** ${data.complexity.total_loops}\n`;
            md += `- **Recursion:** ${data.complexity.has_recursion ? 'Detected' : 'None'}\n`;
            md += `- **Summary:** ${data.complexity.summary}\n\n`;
        }

        // 4. Issues & Warnings
        const issues = data.issues || [];
        md += `## 4. Static Quality Warnings & Recommendations (${issues.length})\n\n`;
        if (issues.length === 0) {
            md += `✨ **No code smells or anti-patterns detected. Code is clean and idiomatic!**\n\n`;
        } else {
            issues.forEach((issue, i) => {
                const lineInfo = issue.line ? ` (Line ${issue.line})` : '';
                md += `### ${i + 1}. [${issue.severity.toUpperCase()}] ${issue.title}${lineInfo}\n\n`;
                md += `- **Diagnostic:** ${issue.message}\n`;
                if (issue.student_hint) {
                    md += `- **Learning Hint:** ${issue.student_hint}\n`;
                }
                if (issue.suggestion) {
                    md += `- **Recommended Fix:** ${issue.suggestion}\n`;
                }
                md += `\n`;
            });
        }

        md += `---\n\n`;
        md += `## 5. Submitted Source Code\n\n`;
        md += `\`\`\`python\n${rawCode}\n\`\`\`\n\n`;
        md += `---\n`;
        md += `*Report generated automatically by AI Code Analyzer & Learning Assistant.*\n`;

        return md;
    }

    /**
     * Trigger browser file download for report
     */
    function downloadReportFile(content, filename = 'code_analysis_report.md') {
        const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // Export report button click listener
    if (btnExportReport) {
        btnExportReport.addEventListener('click', () => {
            if (!currentAnalysisData) return;
            const reportMd = generateMarkdownReport(currentAnalysisData, currentRawCode);
            downloadReportFile(reportMd);
        });
    }

    // Initial counter update and backend connection check
    updateCounters();
    checkBackendConnection();
});
