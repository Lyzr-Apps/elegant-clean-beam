'use client'

import { useState, useRef, useEffect } from 'react'
import { MessageCircle, Send, X, Minimize2, Maximize2, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'

interface ChatMessage {
  id: string
  type: 'user' | 'agent'
  content: string
  timestamp: Date
  isTyping?: boolean
}

interface CollectedData {
  name: string | null
  email: string | null
  use_case: string | null
}

interface AgentResponse {
  success?: boolean
  response: string
  action_taken: 'none' | 'collecting_info' | 'sending_email' | 'searching_knowledge_base'
  collected_data: CollectedData
  interest_detected: boolean
  email_sent: boolean
  metadata: {
    conversation_stage: 'greeting' | 'answering_questions' | 'interest_detected' | 'collecting_info' | 'demo_submitted' | 'closing'
    knowledge_base_used: boolean
    sources_referenced: string[]
  }
}

const AGENT_ID = '690115ea0c12dba4cbb7d8cb'

export default function HomePage() {
  const [isOpen, setIsOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [collectedData, setCollectedData] = useState<CollectedData>({
    name: null,
    email: null,
    use_case: null,
  })
  const [conversationStage, setConversationStage] = useState<string>('greeting')
  const [emailValidated, setEmailValidated] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [isMobile, setIsMobile] = useState(false)

  // Detect mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Initialize with greeting
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      sendInitialGreeting()
    }
  }, [isOpen])

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 100) + 'px'
    }
  }, [inputValue])

  const sendInitialGreeting = async () => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Hello, I want to know about Lyzr.',
          agent_id: AGENT_ID,
        }),
      })

      const data = await response.json()
      if (data.success || data.response) {
        const agentData = data as AgentResponse
        setConversationStage(agentData.metadata.conversation_stage)
        setCollectedData(agentData.collected_data)

        addMessage({
          type: 'agent',
          content: agentData.response,
        })
      }
    } catch (error) {
      console.error('Error:', error)
      addMessage({
        type: 'agent',
        content: 'Hello! Welcome to Lyzr. How can I help you today?',
      })
    } finally {
      setIsLoading(false)
    }
  }

  const addMessage = (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      timestamp: new Date(),
      ...msg,
    }
    setMessages((prev) => [...prev, newMessage])
  }

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const handleSend = async () => {
    if (!inputValue.trim() || isLoading) return

    const userMessage = inputValue.trim()
    addMessage({
      type: 'user',
      content: userMessage,
    })
    setInputValue('')

    // Show typing indicator
    addMessage({
      type: 'agent',
      content: '',
      isTyping: true,
    })

    setIsLoading(true)

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          agent_id: AGENT_ID,
        }),
      })

      const data = await response.json()

      // Remove typing indicator
      setMessages((prev) => prev.filter((m) => !m.isTyping))

      if (data.success || data.response) {
        const agentData = data as AgentResponse
        setConversationStage(agentData.metadata.conversation_stage)
        setCollectedData(agentData.collected_data)

        // Validate email if provided
        if (agentData.collected_data.email) {
          const isValid = validateEmail(agentData.collected_data.email)
          setEmailValidated(isValid)
        }

        addMessage({
          type: 'agent',
          content: agentData.response,
        })

        // Show confirmation message if email was sent
        if (agentData.email_sent) {
          setTimeout(() => {
            addMessage({
              type: 'agent',
              content: 'Perfect! I\'ve sent a demo request notification to our sales team. They\'ll be in touch shortly. Is there anything else you\'d like to know about Lyzr?',
            })
          }, 500)
        }
      }
    } catch (error) {
      console.error('Error:', error)
      setMessages((prev) => prev.filter((m) => !m.isTyping))
      addMessage({
        type: 'agent',
        content: 'I encountered an error processing your message. Please try again.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleClose = () => {
    setIsOpen(false)
    setMessages([])
    setCollectedData({ name: null, email: null, use_case: null })
    setConversationStage('greeting')
    setEmailValidated(false)
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  // FAB Button
  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsOpen(true)}
          className="w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg flex items-center justify-center transition-all duration-200 hover:scale-110"
          aria-label="Open chat"
        >
          <MessageCircle size={28} />
        </button>
      </div>
    )
  }

  return (
    <div
      className={`fixed z-50 transition-all duration-300 ${
        isMobile
          ? 'inset-0 bg-black bg-opacity-30'
          : 'bottom-6 right-6 w-full max-w-[360px] max-h-[600px]'
      }`}
    >
      <Card
        className={`flex flex-col bg-white border border-gray-200 shadow-xl ${
          isMobile
            ? 'h-full w-full rounded-none'
            : `h-[600px] w-[360px] rounded-lg ${isMinimized ? 'max-h-16' : ''}`
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gradient-to-r from-gray-900 to-gray-800 text-white rounded-t-lg">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
              <MessageCircle size={20} className="text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">Lyzr AI Assistant</h3>
              <div className="flex items-center gap-1 text-xs text-green-300">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                Online
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1 hover:bg-gray-700 rounded transition-colors"
              aria-label="Minimize"
            >
              {isMinimized ? <Maximize2 size={18} /> : <Minimize2 size={18} />}
            </button>
            <button
              onClick={handleClose}
              className="p-1 hover:bg-gray-700 rounded transition-colors"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Chat Area */}
        {!isMinimized && (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
              {messages.length === 0 ? (
                <div className="flex items-center justify-center h-full text-gray-400">
                  <p className="text-sm">Start a conversation...</p>
                </div>
              ) : (
                <>
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${
                        message.type === 'user' ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`max-w-xs rounded-lg px-4 py-2 ${
                          message.type === 'user'
                            ? 'bg-blue-600 text-white rounded-br-none'
                            : 'bg-gray-100 text-gray-900 rounded-bl-none'
                        } ${message.isTyping ? 'animate-pulse' : ''}`}
                      >
                        {message.isTyping ? (
                          <div className="flex gap-1">
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100"></div>
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200"></div>
                          </div>
                        ) : (
                          <p className="text-sm break-words">{message.content}</p>
                        )}
                        <div
                          className={`text-xs mt-1 ${
                            message.type === 'user'
                              ? 'text-blue-100'
                              : 'text-gray-500'
                          }`}
                        >
                          {message.timestamp.toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                      {message.type === 'agent' &&
                        collectedData.email &&
                        emailValidated && (
                          <div className="ml-2 flex items-end pb-2">
                            <CheckCircle2 size={16} className="text-green-500" />
                          </div>
                        )}
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* Scroll to bottom button */}
            {messages.length > 3 && (
              <div className="flex justify-center px-4">
                <button
                  onClick={scrollToBottom}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-full p-2 transition-colors"
                  aria-label="Scroll to bottom"
                >
                  <MessageCircle size={16} />
                </button>
              </div>
            )}

            {/* Input Area */}
            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="relative">
                <Textarea
                  ref={textareaRef}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type your message... (Shift+Enter for new line)"
                  className="w-full resize-none pr-12 focus:ring-blue-600 focus:border-blue-600"
                  rows={1}
                  maxLength={500}
                  disabled={isLoading}
                />
                <div className="absolute right-2 top-2 flex items-center gap-2">
                  <button
                    onClick={handleSend}
                    disabled={!inputValue.trim() || isLoading}
                    className="p-2 rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                    aria-label="Send message"
                  >
                    <Send size={18} />
                  </button>
                </div>
              </div>
              <div className="flex justify-between items-center mt-2">
                <span className="text-xs text-gray-500">
                  {inputValue.length}/500
                </span>
                {collectedData.email && emailValidated && (
                  <div className="flex items-center gap-1 text-xs text-green-600">
                    <CheckCircle2 size={14} />
                    Email validated
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
