import { Body, Controller, Delete, HttpCode, Param, Patch } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentAuth } from '../../common/auth/auth.decorators';
import type { AuthContext } from '../../common/auth/auth.decorators';
import { BlogService } from './blog.service';
import { CreateCommentDto } from './dto/post.dto';

/**
 * BLG-07. Comments are created on the post (`POST /api/posts/:id/comments`);
 * once they have their own id they are addressed flat (api-conventions 12).
 */
@ApiTags('Blog')
@ApiCookieAuth('access')
@Controller('comments')
export class CommentsController {
  constructor(private readonly blog: BlogService) {}

  @Patch(':id')
  @ApiOperation({ summary: 'BLG-07: edit your own comment' })
  @ApiOkResponse({ description: 'The updated comment.' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (body is 1-500 characters)' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (absent or not yours)' })
  update(@Param('id') id: string, @Body() dto: CreateCommentDto, @CurrentAuth() auth: AuthContext) {
    return this.blog.updateComment(auth.userId, id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: 'BLG-07: delete your own comment' })
  @ApiOkResponse({ description: 'The comment is gone and the post counters moved.', schema: { example: { success: true } } })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (absent or not yours)' })
  async remove(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.blog.removeComment(auth.userId, id);
    return { success: true };
  }
}
