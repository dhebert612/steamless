import { prisma } from './prisma';
import type { User, Comment, Picture } from "@prisma/client";
import { createHash } from 'crypto';

function isPrismaKnownError(e: unknown): e is { code: string } {
  return e !== null && typeof e === 'object' && 'code' in e && typeof (e as { code: unknown }).code === 'string';
}

export async function createUser (username: string, password: string): Promise<void>{
    const hashPassword = createHash('sha256').update(password, 'utf8').digest('hex');
    try {
        await prisma.user.create({
            data: {
                username: username,
                password: hashPassword
            }
        });
    } catch (e) {
        if (isPrismaKnownError(e) && e.code === 'P2002') {
            console.log(
                'There is a unique constraint violation, a new user cannot be created with this username'
            );
        }
    }

}

export async function getUser (username: string): Promise<User | null>{
    const user = await prisma.user.findUnique({
        where: {
            username: username
        }
    })
    if(!user){
        return null;
    }

    const normalized: User = {
        id: user.id,
        username: user.username,
        password: user.password,
        profilePicture: user.profilePicture ?? ''
    }
    return normalized;
}

export async function createComment(userId: number, comment: string): Promise<void>{
    await prisma.comment.create({
        data: {
            comment: comment,
            userId: userId
        }
    });
}

export async function getCommentByUserId(userId: number): Promise<Comment[]>{
    const commentsUser = await prisma.comment.findMany({
        where: {
            userId: userId
        }
    });

    return commentsUser;
}

export async function getComments(): Promise<Comment[]>{
    const comments = await prisma.comment.findMany();

    return comments;
}

export async function updateComment(commentId: number, newComment: string, userId: number): Promise<Comment | null> {
    // Only update if the comment belongs to the user
    const existing = await prisma.comment.findUnique({
        where: { id: commentId }
    });

    if (!existing || existing.userId !== userId) {
        return null;
    }

    const updated = await prisma.comment.update({
        where: { id: commentId },
        data: { comment: newComment }
    });

    return updated;
}

export async function createPicture(userId: number, picture: string): Promise<void>{
    await prisma.picture.create({
        data: {
            userId: userId,
            picture: picture
        }
    });
}

export async function getPictureByUserId(userId: number): Promise<Picture[]>{
    const pictures = await prisma.picture.findMany({
        where: {
            userId: userId
        }
    });
    return pictures;
}

export async function getPictures(): Promise<Picture[]>{
    const pictures = await prisma.picture.findMany();
    return pictures;
}

export async function getPicturesWithUsernames(): Promise<{ username: string; picture: string }[]> {
    const pictures = await prisma.picture.findMany({
        include: {
            User: {
                select: {
                    username: true
                }
            }
        }
    });
    return pictures.map((p) => ({
        username: p.User.username,
        picture: p.picture
    }));
}
