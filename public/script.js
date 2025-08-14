document.addEventListener("DOMContentLoaded", () => {
  const queryForm = document.getElementById("queryForm")
  const queryInput = document.getElementById("queryInput")
  const submitBtn = document.getElementById("submitBtn")
  const chatMessages = document.getElementById("chatMessages")
  const satisfactionDialog = document.getElementById("satisfactionDialog")
  const satisfiedBtn = document.getElementById("satisfiedBtn")
  const notSatisfiedBtn = document.getElementById("notSatisfiedBtn")
  const suggestionsPanel = document.getElementById("suggestionsPanel")
  const suggestionsList = document.getElementById("suggestionsList")
  const charCount = document.getElementById("charCount")
  const toast = document.getElementById("toast")

  let currentSolution = null
  let sessionEnded = false

  // Initialize character counter
  updateCharCount()

  // Handle suggestion tag clicks
  document.querySelectorAll(".suggestion-tag").forEach((tag) => {
    tag.addEventListener("click", () => {
      const suggestion = tag.getAttribute("data-suggestion")
      if (suggestion && !sessionEnded) {
        queryInput.value = suggestion
        updateCharCount()
        queryInput.focus()
      }
    })
  })

  // Handle form submission
  queryForm.addEventListener("submit", async (e) => {
    e.preventDefault()

    if (sessionEnded) {
      showToast("Session has ended. Please refresh the page to start a new session.", "error")
      return
    }

    const query = queryInput.value.trim()
    if (!query) {
      showToast("Please enter a valid query.", "error")
      return
    }

    if (query.length > 1000) {
      showToast("Query is too long. Please keep it under 1000 characters.", "error")
      return
    }

    // Add user message to chat
    addMessage(query, "user")

    // Clear input and disable form
    queryInput.value = ""
    updateCharCount()
    setLoading(true)
    hideSuggestions()

    try {
      const response = await fetch("/query", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query }),
      })

      const data = await response.json()

      if (data.success) {
        // Add solution message with enhanced formatting
        addMessage(data.solution, "bot", {
          matchScore: data.matchScore,
          matchedKeyword: data.matchedKeyword,
          matchedReply: data.matchedReply,
        })
        currentSolution = data.solution

        // Show satisfaction dialog after a delay
        setTimeout(() => {
          showSatisfactionDialog()
        }, 1500)
      } else {
        // Add error/clarification message
        addMessage(data.message, "bot")

        // Show suggestions if available
        if (data.suggestions && data.suggestions.length > 0) {
          showSuggestions(data.suggestions)
        }

        if (data.maxAttemptsReached) {
          endSession()
        }
      }

      // Update attempt tracker
      updateAttemptTracker(data.attempts || 0)
    } catch (error) {
      console.error("Error:", error)
      addMessage("Sorry, there was an error processing your request. Please try again.", "bot")
      showToast("Network error. Please check your connection and try again.", "error")
    } finally {
      setLoading(false)
    }
  })

  // Handle keyboard shortcuts
  queryInput.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key === "Enter") {
      e.preventDefault()
      queryForm.dispatchEvent(new Event("submit"))
    }
  })

  // Handle character counting
  queryInput.addEventListener("input", function () {
    updateCharCount()
    autoResizeTextarea(this)
  })

  // Handle satisfaction responses
  satisfiedBtn.addEventListener("click", async () => {
    hideSatisfactionDialog()

    try {
      const response = await fetch("/satisfied", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })

      const data = await response.json()
      if (data.success) {
        addMessage(data.message, "bot")
        showToast("Thank you for your feedback!", "success")

        // End session gracefully
        setTimeout(() => {
          endSession(true)
        }, 2000)
      }
    } catch (error) {
      console.error("Error:", error)
      showToast("Error submitting feedback. Please try again.", "error")
    }
  })

  notSatisfiedBtn.addEventListener("click", () => {
    hideSatisfactionDialog()
    addMessage(
      "I understand you need more help. Please provide additional details or rephrase your question, and I'll do my best to assist you.",
      "bot",
    )
    queryInput.focus()
  })

  // Close dialog when clicking backdrop
  satisfactionDialog.addEventListener("click", (e) => {
    if (e.target === satisfactionDialog || e.target.classList.contains("dialog-backdrop")) {
      hideSatisfactionDialog()
      notSatisfiedBtn.click()
    }
  })

  // Helper functions
  function addMessage(content, type, metadata = {}) {
    const messageDiv = document.createElement("div")
    messageDiv.className = `message ${type}-message`

    const avatar = document.createElement("div")
    avatar.className = "message-avatar"

    if (type === "bot") {
      avatar.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="12" cy="12" r="10" fill="#EE0000"/>
          <path d="M8 12h8M12 8v8" stroke="white" stroke-width="2" stroke-linecap="round"/>
        </svg>
      `
    } else {
      avatar.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="12" cy="12" r="10" fill="#4299e1"/>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="12" cy="7" r="4" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `
    }

    const messageContent = document.createElement("div")
    messageContent.className = "message-content"

    // Format content with code blocks and line breaks
    const formattedContent = formatMessageContent(content)
    messageContent.innerHTML = formattedContent

    // Add metadata for bot messages
    if (type === "bot" && metadata.matchScore) {
      const metadataDiv = document.createElement("div")
      metadataDiv.className = "message-metadata"
      metadataDiv.innerHTML = `
        <small style="color: #718096; font-size: 0.75rem; margin-top: 0.5rem; display: block;">
          Match confidence: ${Math.round(metadata.matchScore)}%
          ${metadata.matchedKeyword ? ` • Matched: "${metadata.matchedKeyword}"` : ""}
        </small>
      `
      messageContent.appendChild(metadataDiv)
    }

    messageDiv.appendChild(avatar)
    messageDiv.appendChild(messageContent)

    chatMessages.appendChild(messageDiv)
    chatMessages.scrollTop = chatMessages.scrollHeight

    // Announce to screen readers
    if (type === "bot") {
      announceToScreenReader(`AI Assistant: ${content}`)
    }
  }

  function formatMessageContent(content) {
    // Convert code blocks and preserve line breaks
    return content
      .replace(/```([\s\S]*?)```/g, "<pre><code>$1</code></pre>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\n/g, "<br>")
  }

  function setLoading(loading) {
    if (loading) {
      submitBtn.disabled = true
      submitBtn.innerHTML = '<div class="loading"></div><span>Processing...</span>'
      queryInput.disabled = true
    } else {
      submitBtn.disabled = sessionEnded
      submitBtn.innerHTML = `
        <span>${sessionEnded ? "Session Ended" : "Send Query"}</span>
        ${
          !sessionEnded
            ? '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 1L15 8L8 15M15 8H1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
            : ""
        }
      `
      queryInput.disabled = sessionEnded
      if (!sessionEnded) {
        queryInput.focus()
      }
    }
  }

  function showSatisfactionDialog() {
    satisfactionDialog.classList.remove("hidden")
    satisfiedBtn.focus()
    document.body.style.overflow = "hidden"
  }

  function hideSatisfactionDialog() {
    satisfactionDialog.classList.add("hidden")
    document.body.style.overflow = ""
  }

  function showSuggestions(suggestions) {
    if (!suggestions || suggestions.length === 0) return

    suggestionsList.innerHTML = ""
    suggestions.forEach((suggestion) => {
      const item = document.createElement("div")
      item.className = "suggestion-item"
      item.textContent = suggestion.keyword || suggestion.reply || "Unknown suggestion"
      item.addEventListener("click", () => {
        queryInput.value = item.textContent
        updateCharCount()
        hideSuggestions()
        queryInput.focus()
      })
      suggestionsList.appendChild(item)
    })

    suggestionsPanel.classList.remove("hidden")
  }

  function hideSuggestions() {
    suggestionsPanel.classList.add("hidden")
  }

  function updateCharCount() {
    const count = queryInput.value.length
    charCount.textContent = `${count}/1000`
    charCount.style.color = count > 900 ? "#E53E3E" : count > 800 ? "#F59E0B" : "#718096"
  }

  function autoResizeTextarea(textarea) {
    textarea.style.height = "auto"
    textarea.style.height = Math.min(textarea.scrollHeight, 200) + "px"
  }

  function updateAttemptTracker(attempts) {
    const dots = document.querySelectorAll(".attempt-dot")
    const countElement = document.querySelector(".attempt-count")

    dots.forEach((dot, index) => {
      dot.classList.toggle("used", index < attempts)
    })

    if (countElement) {
      countElement.textContent = `${attempts}/3`
    }
  }

  function endSession(successful = false) {
    sessionEnded = true
    queryInput.disabled = true
    submitBtn.disabled = true
    setLoading(false)

    if (!successful) {
      setTimeout(() => {
        addMessage("This AI session has been closed. Please refresh the page to start a new session.", "bot")
        showToast("Session ended. Refresh the page to start over.", "error")
      }, 1000)
    } else {
      setTimeout(() => {
        addMessage("Feel free to refresh the page if you have more questions!", "bot")
      }, 1000)
    }
  }

  function showToast(message, type = "info") {
    toast.textContent = message
    toast.className = `toast ${type}`
    toast.classList.remove("hidden")

    setTimeout(() => {
      toast.classList.add("hidden")
    }, 5000)
  }

  function announceToScreenReader(message) {
    const announcement = document.createElement("div")
    announcement.setAttribute("aria-live", "polite")
    announcement.setAttribute("aria-atomic", "true")
    announcement.className = "sr-only"
    announcement.textContent = message
    document.body.appendChild(announcement)

    setTimeout(() => {
      document.body.removeChild(announcement)
    }, 1000)
  }

  // Initialize focus
  queryInput.focus()

  // Handle page visibility changes
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !sessionEnded) {
      queryInput.focus()
    }
  })
})
