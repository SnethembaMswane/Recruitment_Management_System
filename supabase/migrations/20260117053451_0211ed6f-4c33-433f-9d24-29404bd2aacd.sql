-- Fix: Add default RLS policy to block anonymous/public access to notification_preferences
-- The existing policies only allow authenticated users to access their own data
-- Adding explicit denial for anon role to be extra safe

-- For notification_preferences, ensure no public access
CREATE POLICY "Block anonymous access to notification preferences"
ON public.notification_preferences
FOR ALL
TO anon
USING (false);

-- Add policy for anonymous chat to be isolated (optional additional security)
-- Note: Anonymous chat is intentional for AI assistant, but let's ensure it can't access authenticated user data
CREATE POLICY "Anonymous chats cannot see authenticated user chats"
ON public.chat_conversations
FOR SELECT
TO anon
USING (user_id IS NULL);

CREATE POLICY "Anonymous chats cannot see authenticated messages"
ON public.chat_messages
FOR SELECT
TO anon
USING (EXISTS (
  SELECT 1 FROM chat_conversations
  WHERE chat_conversations.id = chat_messages.conversation_id
  AND chat_conversations.user_id IS NULL
));