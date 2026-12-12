
const GITHUB_USERNAME = "AayushBarik07";
const README_PATH = "README.md";
const START_MARKER = "<!-- PINNED_PROJECTS:START -->";
const END_MARKER = "<!-- PINNED_PROJECTS:END -->";

const token = process.env.PINNED_REPOS_TOKEN;

if (!token) {
  throw new Error("PINNED_REPOS_TOKEN environment variable is missing.");
}

// Fetch the user's pinned repositories through GitHub GraphQL.
async function fetchPinnedRepositories() {
  const query = `
    query($username: String!) {
      user(login: $username) {
        pinnedItems(first: 6, types: REPOSITORY) {
          nodes {
            ... on Repository {
              name
              description
              url
              primaryLanguage {
                name
                color
              }
              stargazerCount
            }
          }
        }
      }
    }
  `;

  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "GitHub-Featured-Projects-Sync"
    },
    body: JSON.stringify({
      query,
      variables: { username: GITHUB_USERNAME }
    })
  });

  if (!response.ok) {
    throw new Error(
      `GitHub API request failed: ${response.status} ${response.statusText}`
    );
  }

  const result = await response.json();

  if (result.errors?.length) {
    throw new Error(
      `GitHub GraphQL error: ${result.errors.map(e => e.message).join("; ")}`
    );
  }

  if (!result.data?.user) {
    throw new Error(`GitHub user ${GITHUB_USERNAME} was not found.`);
  }

  return result.data.user.pinnedItems.nodes;
}

// Escape text before inserting it into HTML.
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// Generate responsive-looking repository cards using
// GitHub-supported Markdown and HTML.
function generateProjectCards(repositories) {
  if (!repositories.length) {
    return "No pinned repositories were found.";
  }

  const cards = repositories.map(repo => {
    const name = escapeHTML(repo.name);
    const description = escapeHTML(
      repo.description || "Explore this project on GitHub."
    );
    const url = escapeHTML(repo.url);
    const language = escapeHTML(
      repo.primaryLanguage?.name || "Not specified"
    );
    const color = /^#[0-9A-Fa-f]{6}$/.test(
      repo.primaryLanguage?.color || ""
    )
      ? repo.primaryLanguage.color
      : "#8B949E";

    return `
<td width="50%" valign="top">
  <h3>
    <a href="${url}">📁 ${name}</a>
  </h3>
  <p>${description}</p>
  <p>
    <img src="https://img.shields.io/badge/${encodeURIComponent(language)}-${color.replace("#", "")}?style=flat-square&logoColor=white" alt="${language}" />
    &nbsp;
    ⭐ ${repo.stargazerCount}
  </p>
</td>`.trim();
  });

  const rows = [];

  for (let i = 0; i < cards.length; i += 2) {
    const secondCard = cards[i + 1] || '<td width="50%"></td>';
    rows.push(`<tr>\n${cards[i]}\n${secondCard}\n</tr>`);
  }

  return `
<table width="100%">
${rows.join("\n")}
</table>

<p align="center">
  <a href="https://github.com/${GITHUB_USERNAME}?tab=repositories">
    <img src="https://img.shields.io/badge/EXPLORE_ALL_REPOSITORIES-Visit_GitHub-2F81F7?style=for-the-badge&logo=github&logoColor=white" alt="Explore all repositories" />
  </a>
</p>
`.trim();
}

// Update README between the designated markers.
async function updateReadme(repositories) {
  const fs = await import("node:fs/promises");

  const readme = await fs.readFile(README_PATH, "utf8");

  const startIndex = readme.indexOf(START_MARKER);
  const endIndex = readme.indexOf(END_MARKER);

  if (
    startIndex === -1 ||
    endIndex === -1 ||
    endIndex <= startIndex
  ) {
    throw new Error(
      "Featured Projects markers are missing or incorrectly ordered in README.md."
    );
  }

  const projectContent = generateProjectCards(repositories);

  const updatedReadme =
    readme.slice(0, startIndex + START_MARKER.length) +
    "\n\n" +
    projectContent +
    "\n\n" +
    readme.slice(endIndex);

  if (updatedReadme === readme) {
    console.log("README is already up to date.");
    return;
  }

  await fs.writeFile(README_PATH, updatedReadme, "utf8");

  console.log(
    `Successfully updated Featured Projects with ${repositories.length} pinned repositories.`
  );
}

// Main execution.
async function main() {
  console.log(`Fetching pinned repositories for ${GITHUB_USERNAME}...`);

  const repositories = await fetchPinnedRepositories();

  console.log(`Found ${repositories.length} pinned repositories.`);

  await updateReadme(repositories);
}

main().catch(error => {
  console.error("Featured Projects synchronization failed:", error);
  process.exitCode = 1;
});
