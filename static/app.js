
const $ = s => document.querySelector(s);

const el = (tag, text, props = {}) =>
    Object.assign(document.createElement(tag), {
        textContent: text,
        ...props
    });

async function api(url, body) {
    const options = body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        }
        : {};

    const response = await fetch(url, options);
    const data = await response.json();

    $("#msg").textContent = response.ok ? "" : data.error;

    if (!response.ok) {
        throw new Error(data.error);
    }

    return data;
}


// Load all six subjects into the dropdown.
async function loadSubjects() {
    try {
        const data = await api("/api/subjects");
        const dropdown = $("#goal");

        dropdown.replaceChildren(
            el("option", "Select a subject", { value: "" })
        );

        data.subjects.forEach(subject => {
            dropdown.append(
                el("option", subject, { value: subject })
            );
        });

    } catch (error) {
        $("#msg").textContent = "Unable to load subjects.";
    }
}


// Login form.
$("#login").onsubmit = async event => {
    event.preventDefault();

    try {
        const formData = Object.fromEntries(
            new FormData(event.target)
        );

        const data = await api("/api/login", formData);

        show(data);
        event.target.hidden = true;

    } catch (error) {
        console.error(error);
    }
};


// Display the selected learning path.
function show(data) {
    const completed = data.path.filter(
        concept => concept.status === "mastered"
    ).length;

    const heading = el(
        "h2",
        `${data.name}: ${data.goal}`
    );

    const progressText = el(
        "p",
        `${completed} of ${data.path.length} topics mastered`
    );

    const progress = el("progress", "", {
        max: data.path.length,
        value: completed
    });

    const subjectLabel = el("label", "Switch subject: ");
    subjectLabel.htmlFor = "subject-switch";

    const subjectSelect = el("select", "", {
        id: "subject-switch"
    });

    data.subjects.forEach(subject => {
        subjectSelect.append(
            el("option", subject, {
                value: subject,
                selected: subject === data.goal
            })
        );
    });

    subjectSelect.onchange = async () => {
        try {
            const result = await api("/api/subject", {
                goal: subjectSelect.value
            });

            show(result);

        } catch (error) {
            console.error(error);
        }
    };

    $("#dash").replaceChildren(
        heading,
        subjectLabel,
        subjectSelect,
        progressText,
        progress,
        ...data.path.map(card)
    );

    loadGraph();
}


// Load the knowledge graph.
async function loadGraph() {
    try {
        const data = await api("/api/graph");
        const container = $("#graph-container");

        container.replaceChildren();

        data.edges.forEach(edge => {
            const source = data.nodes.find(
                node => node.id === edge.from
            );

            const target = data.nodes.find(
                node => node.id === edge.to
            );

            if (source && target) {
                container.append(
                    el("p", `${source.name} → ${target.name}`, {
                        className: "graph-edge"
                    })
                );
            }
        });

        data.nodes.forEach(node => {
            const item = el("div", "", {
                className: "graph-node " + node.status
            });

            item.append(
                el("strong", node.name),
                el("p", node.status.toUpperCase()),
                el(
                    "small",
                    node.score === null
                        ? "Not attempted"
                        : `Score: ${node.score}%`
                )
            );

            container.append(item);
        });

    } catch (error) {
        $("#graph-container").textContent =
            "Unable to load knowledge graph.";
    }
}


// Display one concept card.
function card(concept, index) {
    const box = el("div", "", {
        className: "card " + concept.status
    });

    box.append(
        el("h3", `${index + 1}. ${concept.name}`),
        el(
            "p",
            concept.status +
            (concept.score === null
                ? ""
                : ` (score ${concept.score}%)`) +
            (concept.pre.length
                ? `. Needs: ${concept.pre.join(", ")}`
                : "")
        )
    );

    if (concept.status !== "locked") {
        box.append(
            el("a", "Notes", {
                href: concept.notes,
                target: "_blank",
                rel: "noopener noreferrer"
            }),
            el("a", "Videos", {
                href: concept.video,
                target: "_blank",
                rel: "noopener noreferrer"
            }),
            el("p", "Practice: " + concept.task),
            el("button", "Take quiz", {
                onclick: () => quiz(concept.id, box)
            })
        );
    }

    return box;
}


// Load and submit a concept quiz.
async function quiz(id, box) {
    if (box.querySelector("form")) return;

    try {
        const questions = await api("/api/quiz/" + id);
        const form = el("form", "");

        questions.forEach((question, index) => {
            form.append(el("p", question.q));

            question.options.forEach((option, optionIndex) => {
                const label = el("label", "");

                label.append(
                    el("input", "", {
                        type: "radio",
                        name: "q" + index,
                        value: optionIndex,
                        required: true
                    }),
                    " " + option
                );

                form.append(label);
            });
        });

        form.append(el("button", "Submit"));

        form.onsubmit = async event => {
            event.preventDefault();

            try {
                const answers = new FormData(form);

                const result = await api(
                    "/api/quiz/" + id,
                    {
                        answers: questions.map(
                            (_, index) =>
                                Number(answers.get("q" + index))
                        )
                    }
                );

                show(result);

            } catch (error) {
                console.error(error);
            }
        };

        box.append(form);

    } catch (error) {
        console.error(error);
    }
}


// Start by loading the subjects.
loadSubjects();
